from functools import lru_cache
from urllib.parse import urlencode
import urllib.request
import urllib.error
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import pandas as pd
import joblib
import json
import os

# Import MySQL connection function
from database import get_connection
from auth import get_current_user, router as auth_router, validate_request_origin


# --------------------------------
# 1. CREATE FASTAPI APPLICATION
# --------------------------------

app = FastAPI(
    title="RoadGuardAI API",
    description="Road Accident Severity Prediction API",
    version="1.0.0"
)
ALLOWED_FRONTEND_ORIGINS = {
    "http://127.0.0.1:5500",
    "http://localhost:5500",
}
ALLOWED_FRONTEND_ORIGINS.update(
    origin.strip()
    for origin in os.getenv("FRONTEND_ORIGINS", "").split(",")
    if origin.strip()
)
for public_origin in (
    os.getenv("RENDER_EXTERNAL_URL", ""),
    os.getenv("PUBLIC_URL", ""),
):
    if public_origin.strip():
        ALLOWED_FRONTEND_ORIGINS.add(public_origin.strip().rstrip("/"))

railway_public_domain = os.getenv("RAILWAY_PUBLIC_DOMAIN", "").strip().strip("/")
if railway_public_domain:
    ALLOWED_FRONTEND_ORIGINS.add(f"https://{railway_public_domain}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(ALLOWED_FRONTEND_ORIGINS),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router)


@app.middleware("http")
async def protect_cookie_mutations(request: Request, call_next):
    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        try:
            validate_request_origin(request, ALLOWED_FRONTEND_ORIGINS)
        except HTTPException as error:
            return JSONResponse(
                status_code=error.status_code,
                content={"detail": error.detail},
            )
    return await call_next(request)

# --------------------------------
# 2. LOAD ML MODEL AND METADATA
# --------------------------------

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "frontend"))
###CSV PATH CHECK
ACCIDENTS_CSV = os.path.abspath(
    os.path.join(BASE_DIR, "..", "US_Accidents_Last_3_Years.csv")
)
print("Accident CSV path:", ACCIDENTS_CSV)
print("Accident CSV found:", os.path.exists(ACCIDENTS_CSV))

MODEL_PATH = os.path.join(
    BASE_DIR, "model", "roadguardai_final_model.pkl"
)

METADATA_PATH = os.path.join(
    BASE_DIR, "model", "roadguardai_final_metadata.json"
)

model = joblib.load(MODEL_PATH)

with open(METADATA_PATH, "r") as file:
    metadata = json.load(file)
# --------------------------------
# HOTSPOT DATA API
# --------------------------------
@lru_cache(maxsize=1)
def load_hotspot_rows():
    if not os.path.isfile(ACCIDENTS_CSV):
        raise HTTPException(
            status_code=503,
            detail="Hotspot dataset is not available on this deployment.",
        )

    accidents = pd.read_csv(
        ACCIDENTS_CSV,
        usecols=["Start_Lat", "Start_Lng", "Severity", "State", "Start_Time"]
    )
    accidents["Start_Time"] = pd.to_datetime(
        accidents["Start_Time"], errors="coerce"
    )
    return accidents.dropna(
        subset=["Start_Lat", "Start_Lng", "Severity"]
    )

@app.get("/hotspots", dependencies=[Depends(get_current_user)])
def get_hotspots(
    limit: int = Query(default=100, ge=1, le=500),
    min_accidents: int = Query(default=5, ge=1),
    state: str | None = Query(default=None, min_length=2, max_length=2),
    time_period: str = Query(default="all")
):
    accidents = load_hotspot_rows()
    if state:
        state = state.strip().upper()
        accidents = accidents[accidents["State"] == state]

    time_period = time_period.strip().lower()
    if time_period == "rush":
        hours = accidents["Start_Time"].dt.hour
        accidents = accidents[hours.isin([7, 8, 9, 16, 17, 18, 19])]
    elif time_period == "night":
        hours = accidents["Start_Time"].dt.hour
        accidents = accidents[(hours >= 20) | (hours < 6)]
    elif time_period != "all":
        raise HTTPException(
            status_code=400,
            detail="time_period must be all, rush, or night"
        )

    # Group coordinates into cells about 0.01 degrees wide.
    cells = accidents.assign(
        lat_bin=(accidents["Start_Lat"] / 0.01).round() * 0.01,
        lng_bin=(accidents["Start_Lng"] / 0.01).round() * 0.01,
        serious=(accidents["Severity"] >= 3).astype("int8")
    )

    grouped = cells.groupby(
        ["lat_bin", "lng_bin"], as_index=False
    ).agg(
        accident_count=("Severity", "size"),
        serious_count=("serious", "sum"),
        avg_severity=("Severity", "mean"),
        latitude=("Start_Lat", "mean"),
        longitude=("Start_Lng", "mean")
    )

    grouped = grouped[grouped["accident_count"] >= min_accidents]
    grouped = grouped.sort_values(
        ["serious_count", "accident_count"],
        ascending=[False, False]
    ).head(limit)

    hotspots = []
    for row in grouped.itertuples(index=False):
        hotspots.append({
            "latitude": float(row.latitude),
            "longitude": float(row.longitude),
            "accident_count": int(row.accident_count),
            "serious_count": int(row.serious_count),
            "serious_rate_pct": round(
                100 * int(row.serious_count) / int(row.accident_count), 1
            ),
            "avg_severity": round(float(row.avg_severity), 2)
        })

    return {
        "data_source": "US_Accidents_Last_3_Years.csv",
        "grid_size_degrees": 0.01,
        "hotspots": hotspots
    }

# --------------------------------
# 3. DEFINE INPUT DATA STRUCTURE
# --------------------------------

class AccidentInput(BaseModel):

    Start_Lat: float = Field(ge=-90, le=90)
    Start_Lng: float = Field(ge=-180, le=180)

    Junction: int = Field(ge=0, le=1)
    Traffic_Signal: int = Field(ge=0, le=1)

    Month: int = Field(ge=1, le=12)
    Day: int = Field(ge=1, le=31)
    Hour: int = Field(ge=0, le=23)
    DayOfWeek: int = Field(ge=0, le=6)

    IsWeekend: int = Field(ge=0, le=1)
    IsRushHour: int = Field(ge=0, le=1)
    IsNight: int = Field(ge=0, le=1)

    State: str
    Timezone: str
    Weather_Condition: str


# --------------------------------
# 4. HOME ENDPOINT
# --------------------------------

@app.get("/")
def home():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))


# --------------------------------
# 5. HEALTH ENDPOINT
# --------------------------------

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "model_loaded": model is not None
    }


# --------------------------------
# 6. MODEL INFORMATION ENDPOINT
# --------------------------------

@app.get("/model-info")
def model_info():

    return {
        "project": metadata["project"],
        "model_name": metadata["model_name"],
        "features": metadata["features"],
        "accuracy": metadata["accuracy"],
        "balanced_accuracy": metadata["balanced_accuracy"],
        "macro_f1": metadata["macro_f1"]
    }


# --------------------------------
# 7. PREDICTION ENDPOINT
# --------------------------------

@app.post("/predict")
def predict_accident(
    data: AccidentInput,
    current_user: dict = Depends(get_current_user),
):

    connection = None
    cursor = None

    try:

        # Convert input into DataFrame
        input_data = pd.DataFrame(
            [data.model_dump()],
            columns=metadata["features"]
        )

        # Generate prediction
        prediction = int(model.predict(input_data)[0])

        # Generate class probabilities
        probabilities = model.predict_proba(input_data)[0]

        probability_data = {
            str(int(class_label)): round(float(probability), 4)
            for class_label, probability
            in zip(model.classes_, probabilities)
        }

        # --------------------------------
        # 8. SAVE PREDICTION INTO MYSQL
        # --------------------------------

        connection = get_connection()

        if connection is None:
            raise HTTPException(
                status_code=503,
                detail="Database connection unavailable"
            )

        cursor = connection.cursor()

        insert_query = """
        INSERT INTO prediction_history (
            user_id,
            Start_Lat, Start_Lng,
            Junction, Traffic_Signal,
            Month, Day, Hour, DayOfWeek,
            IsWeekend, IsRushHour, IsNight,
            State, Timezone, Weather_Condition,
            predicted_severity, class_probabilities
        )
        VALUES (
            %s, %s, %s, %s, %s,
            %s, %s, %s, %s,
            %s, %s, %s,
            %s, %s, %s,
            %s, %s
        )
        """

        values = (
            current_user["id"],
            data.Start_Lat,
            data.Start_Lng,
            data.Junction,
            data.Traffic_Signal,
            data.Month,
            data.Day,
            data.Hour,
            data.DayOfWeek,
            data.IsWeekend,
            data.IsRushHour,
            data.IsNight,
            data.State,
            data.Timezone,
            data.Weather_Condition,
            prediction,
            json.dumps(probability_data)
        )

        cursor.execute(insert_query, values)

        connection.commit()

        saved_id = cursor.lastrowid

        # Return prediction result
        return {
            "prediction_id": saved_id,
            "predicted_severity": prediction,
            "message": "Prediction generated and saved successfully",
            "class_probabilities": probability_data
        }

    except HTTPException:
        raise

    except Exception as error:

        if connection and connection.is_connected():
            connection.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Prediction or database error: {str(error)}"
        )

    finally:

        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()
#TO DISPLAY PREDICTION HISTORY IN FRONTEND
@app.get("/history")
def get_prediction_history(
    limit: int | None = Query(default=None, ge=1, le=1000),
    current_user: dict = Depends(get_current_user),
):
    connection = None
    cursor = None

    try:
        connection = get_connection()

        if connection is None:
            raise HTTPException(
                status_code=503,
                detail="Database connection unavailable"
            )

        cursor = connection.cursor(dictionary=True)

        owner_filter = (
            "" if current_user["role"] == "admin" else "WHERE history.user_id = %s"
        )
        query_params = [] if current_user["role"] == "admin" else [current_user["id"]]
        history_query = f"""
            SELECT
                history.id,
                history.user_id,
                users.full_name AS owner_name,
                history.Start_Lat,
                history.Start_Lng,
                history.predicted_severity,
                history.class_probabilities,
                history.created_at
            FROM prediction_history AS history
            LEFT JOIN users ON users.id = history.user_id
            {owner_filter}
            ORDER BY history.created_at DESC, history.id DESC
        """
        if limit is not None:
            history_query += " LIMIT %s"
            query_params.append(limit)
        cursor.execute(history_query, tuple(query_params))

        records = cursor.fetchall()

        for record in records:
            record.pop("user_id", None)
            if isinstance(record["class_probabilities"], str):
                record["class_probabilities"] = json.loads(
                    record["class_probabilities"]
                )

            if record["created_at"]:
                record["created_at"] = record["created_at"].isoformat()

        return {
            "total_returned": len(records),
            "predictions": records
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"History retrieval error: {str(error)}"
        )

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()
@app.get("/history/{prediction_id}")
def get_prediction_by_id(
    prediction_id: int,
    current_user: dict = Depends(get_current_user),
):

    connection = None
    cursor = None

    try:
        connection = get_connection()

        if connection is None:
            raise HTTPException(
                status_code=503,
                detail="Database connection unavailable"
            )

        cursor = connection.cursor(dictionary=True)

        if current_user["role"] == "admin":
            cursor.execute("""
                SELECT history.*, users.full_name AS owner_name
                FROM prediction_history AS history
                LEFT JOIN users ON users.id = history.user_id
                WHERE history.id = %s
            """, (prediction_id,))
        else:
            cursor.execute("""
                SELECT history.*, users.full_name AS owner_name
                FROM prediction_history AS history
                LEFT JOIN users ON users.id = history.user_id
                WHERE history.id = %s AND history.user_id = %s
            """, (prediction_id, current_user["id"]))

        record = cursor.fetchone()

        if record is None:
            raise HTTPException(
                status_code=404,
                detail="Prediction not found"
            )

        if isinstance(record["class_probabilities"], str):
            record["class_probabilities"] = json.loads(
                record["class_probabilities"]
            )

        if record["created_at"]:
            record["created_at"] = record["created_at"].isoformat()
        record.pop("user_id", None)

        return record

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Database error: {str(error)}"
        )

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()


@app.delete("/history/{prediction_id}")
def delete_prediction(
    prediction_id: int,
    current_user: dict = Depends(get_current_user),
):
    connection = get_connection()
    if connection is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection unavailable",
        )

    cursor = None
    try:
        cursor = connection.cursor()
        if current_user["role"] == "admin":
            cursor.execute(
                "DELETE FROM prediction_history WHERE id = %s",
                (prediction_id,),
            )
        else:
            cursor.execute(
                "DELETE FROM prediction_history WHERE id = %s AND user_id = %s",
                (prediction_id, current_user["id"]),
            )

        if cursor.rowcount == 0:
            raise HTTPException(status_code=404, detail="Prediction not found")

        connection.commit()
        return {
            "success": True,
            "deleted_id": prediction_id,
            "message": "Prediction deleted successfully",
        }
    except HTTPException:
        connection.rollback()
        raise
    except Exception as error:
        connection.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Prediction deletion error: {str(error)}",
        )
    finally:
        if cursor:
            cursor.close()
        connection.close()

# --------------------------------
# 9. EMERGENCY ASSISTANCE API
# --------------------------------

class EmergencyRequest(BaseModel):

    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)

    address: str | None = None
    city: str | None = None
    state: str | None = None

    incident_description: str | None = None
    caller_phone: str | None = None


# --------------------------------
# 10. SAVE EMERGENCY REQUEST
# --------------------------------

@app.post("/emergency-requests")
def create_emergency_request(
    data: EmergencyRequest,
    current_user: dict = Depends(get_current_user),
):

    connection = None
    cursor = None

    try:

        connection = get_connection()

        if connection is None:
            raise HTTPException(
                status_code=503,
                detail="Database connection unavailable"
            )

        cursor = connection.cursor()

        insert_query = """
        INSERT INTO emergency_requests (
            user_id,
            latitude,
            longitude,
            address,
            city,
            state,
            incident_description,
            caller_phone,
            request_status,
            dispatch_status
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """

        values = (
            current_user["id"],
            data.latitude,
            data.longitude,
            data.address,
            data.city,
            data.state,
            data.incident_description,
            data.caller_phone,
            "submitted",
            "not_dispatched"
        )

        cursor.execute(insert_query, values)

        connection.commit()

        request_id = cursor.lastrowid

        return {
            "success": True,
            "request_id": request_id,
            "request_status": "submitted",
            "dispatch_status": "not_dispatched",
            "message": "Emergency request saved successfully"
        }

    except HTTPException:
        raise

    except Exception as error:

        if connection and connection.is_connected():
            connection.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Emergency request error: {str(error)}"
        )

    finally:

        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()


# --------------------------------
# 11. GET EMERGENCY REQUEST HISTORY
# --------------------------------

@app.get("/emergency-requests")
def get_emergency_requests(
    limit: int = Query(default=20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
):

    connection = None
    cursor = None

    try:

        connection = get_connection()

        if connection is None:
            raise HTTPException(
                status_code=503,
                detail="Database connection unavailable"
            )

        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT *
            FROM emergency_requests
            WHERE user_id = %s
            ORDER BY created_at DESC, id DESC
            LIMIT %s
        """, (current_user["id"], limit))

        records = cursor.fetchall()

        for record in records:
            record.pop("user_id", None)
            if record["created_at"]:
                record["created_at"] = (
                    record["created_at"].isoformat()
                )

        return {
            "total_returned": len(records),
            "emergency_requests": records
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Emergency history error: {str(error)}"
        )

    finally:

        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()


# --------------------------------
# 12. NEARBY HOSPITAL SEARCH
# --------------------------------

@app.get("/nearby-hospitals", dependencies=[Depends(get_current_user)])
def get_nearby_hospitals(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
    radius: int = Query(default=5000, ge=500, le=20000)
):
    overpass_servers = [
    "https://maps.vk.com/osm/tools/overpass/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass-api.de/api/interpreter"
]

    overpass_query = f"""
    [out:json][timeout:25];
    (
      node["amenity"="hospital"](around:{radius},{latitude},{longitude});
      way["amenity"="hospital"](around:{radius},{latitude},{longitude});
      relation["amenity"="hospital"](around:{radius},{latitude},{longitude});
    );
    out center;
    """

    errors = []
    result = None

    # Try available Overpass servers
    for server in overpass_servers:

        try:

            request_data = urlencode({
                "data": overpass_query
            }).encode("utf-8")

            request = urllib.request.Request(
                server,
                data=request_data,
                headers={
                    "Content-Type": "application/x-www-form-urlencoded",
                    "User-Agent": "RoadGuardAI/1.0"
                },
                method="POST"
            )

            with urllib.request.urlopen(
                request, timeout=40
            ) as response:

                result = json.loads(
                    response.read().decode("utf-8")
                )

            break

        except Exception as error:

            errors.append(
                f"{server}: {str(error)}"
            )

    if result is None:
        raise HTTPException(
            status_code=502,
            detail={
                "message": "All hospital search servers failed",
                "errors": errors
            }
        )

    hospitals = []

    for element in result.get("elements", []):

        tags = element.get("tags", {})

        if element["type"] == "node":

            lat = element.get("lat")
            lon = element.get("lon")

        else:

            center = element.get("center", {})
            lat = center.get("lat")
            lon = center.get("lon")

        if lat is None or lon is None:
            continue

        hospital = {
            "osm_id": element["id"],
            "name": tags.get(
                "name", "Unnamed Hospital"
            ),
            "latitude": lat,
            "longitude": lon,
            "address": ", ".join(filter(None, [
                tags.get("addr:housenumber"),
                tags.get("addr:street"),
                tags.get("addr:city"),
                tags.get("addr:state"),
                tags.get("addr:postcode")
            ])) or None,
            "phone": tags.get("phone") or tags.get(
                "contact:phone"
            ),
            "website": tags.get("website"),
            "map_url": (
                f"https://www.openstreetmap.org/"
                f"{element['type']}/{element['id']}"
            )
        }

        hospitals.append(hospital)

    return {
        "success": True,
        "search_location": {
            "latitude": latitude,
            "longitude": longitude
        },
        "radius_meters": radius,
        "total_hospitals": len(hospitals),
        "hospitals": hospitals,
        "source": "OpenStreetMap"
    }


# --------------------------------
# 13. NEARBY AMBULANCE SERVICES SEARCH
# --------------------------------

@app.get("/nearby-ambulance-services", dependencies=[Depends(get_current_user)])
def get_nearby_ambulance_services(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
    radius: int = Query(default=5000, ge=500, le=20000)
):
    """Search OpenStreetMap for nearby ambulance stations without claiming vehicle availability or dispatch."""
    overpass_servers = [
        "https://maps.vk.com/osm/tools/overpass/api/interpreter",
        "https://overpass.private.coffee/api/interpreter",
        "https://overpass-api.de/api/interpreter"
    ]

    overpass_query = f"""
    [out:json][timeout:25];
    (
      node["emergency"="ambulance_station"](around:{radius},{latitude},{longitude});
      way["emergency"="ambulance_station"](around:{radius},{latitude},{longitude});
      relation["emergency"="ambulance_station"](around:{radius},{latitude},{longitude});
      node["amenity"="ambulance_station"](around:{radius},{latitude},{longitude});
      way["amenity"="ambulance_station"](around:{radius},{latitude},{longitude});
      relation["amenity"="ambulance_station"](around:{radius},{latitude},{longitude});
    );
    out center;
    """

    errors = []
    result = None

    # Try available Overpass servers
    for server in overpass_servers:
        try:
            request_data = urlencode({
                "data": overpass_query
            }).encode("utf-8")

            request = urllib.request.Request(
                server,
                data=request_data,
                headers={
                    "Content-Type": "application/x-www-form-urlencoded",
                    "User-Agent": "RoadGuardAI/1.0"
                },
                method="POST"
            )

            with urllib.request.urlopen(request, timeout=40) as response:
                result = json.loads(response.read().decode("utf-8"))

            break

        except Exception as error:
            errors.append(f"{server}: {str(error)}")

    if result is None:
        raise HTTPException(
            status_code=502,
            detail={
                "message": "All ambulance service search servers failed",
                "errors": errors
            }
        )

    ambulance_services = []
    seen_elements = set()

    for element in result.get("elements", []):
        element_key = (element.get("type"), element.get("id"))
        if element_key in seen_elements:
            continue
        seen_elements.add(element_key)

        tags = element.get("tags", {})

        if element["type"] == "node":
            lat = element.get("lat")
            lon = element.get("lon")
        else:
            center = element.get("center", {})
            lat = center.get("lat")
            lon = center.get("lon")

        if lat is None or lon is None:
            continue

        service = {
            "osm_id": element["id"],
            "name": tags.get("name", "Unnamed Ambulance Station"),
            "latitude": lat,
            "longitude": lon,
            "address": ", ".join(filter(None, [
                tags.get("addr:housenumber"),
                tags.get("addr:street"),
                tags.get("addr:city"),
                tags.get("addr:state"),
                tags.get("addr:postcode")
            ])) or None,
            "phone": tags.get("phone") or tags.get("contact:phone"),
            "operator": tags.get("operator"),
            "website": tags.get("website") or tags.get("contact:website"),
            "map_url": (
                f"https://www.openstreetmap.org/"
                f"{element['type']}/{element['id']}"
            )
        }

        ambulance_services.append(service)

    return {
        "success": True,
        "search_location": {
            "latitude": latitude,
            "longitude": longitude
        },
        "radius_meters": radius,
        "total_ambulance_services": len(ambulance_services),
        "ambulance_services": ambulance_services,
        "source": "OpenStreetMap"
    }


# --------------------------------
# 14. DASHBOARD STATISTICS API
# --------------------------------

@app.get("/dashboard-stats")
def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    """Return aggregated RoadGuardAI prediction statistics from prediction_history."""
    connection = None
    cursor = None

    try:
        connection = get_connection()

        if connection is None:
            raise HTTPException(
                status_code=503,
                detail="Database connection unavailable"
            )

        cursor = connection.cursor(dictionary=True)
        owner_filter = (
            "" if current_user["role"] == "admin" else "WHERE user_id = %s"
        )
        query_params = () if current_user["role"] == "admin" else (current_user["id"],)

        # 1. Total recorded predictions
        cursor.execute(f"""
            SELECT COUNT(*) AS total_predictions
            FROM prediction_history
            {owner_filter}
        """, query_params)
        total_row = cursor.fetchone()
        total_predictions = int(total_row["total_predictions"]) if total_row else 0

        # 2. Prediction counts by severity (1-4, including 0 for missing classes)
        cursor.execute(f"""
            SELECT predicted_severity, COUNT(*) AS prediction_count
            FROM prediction_history
            {owner_filter}
            GROUP BY predicted_severity
        """, query_params)
        severity_counts = {"1": 0, "2": 0, "3": 0, "4": 0}
        for row in cursor.fetchall():
            sev_key = str(int(row["predicted_severity"]))
            if sev_key in severity_counts:
                severity_counts[sev_key] = int(row["prediction_count"])

        # 3. Prediction counts grouped by State
        cursor.execute(f"""
            SELECT
                COALESCE(NULLIF(TRIM(State), ''), 'Unknown') AS state_name,
                COUNT(*) AS prediction_count
            FROM prediction_history
            {owner_filter}
            GROUP BY state_name
            ORDER BY prediction_count DESC, state_name ASC
        """, query_params)
        state_wise = [
            {
                "state": row["state_name"],
                "prediction_count": int(row["prediction_count"])
            }
            for row in cursor.fetchall()
        ]

        # 4. Prediction counts grouped by State and predicted_severity
        cursor.execute(f"""
            SELECT
                COALESCE(NULLIF(TRIM(State), ''), 'Unknown') AS state_name,
                predicted_severity,
                COUNT(*) AS prediction_count
            FROM prediction_history
            {owner_filter}
            GROUP BY state_name, predicted_severity
            ORDER BY state_name ASC, predicted_severity ASC
        """, query_params)
        state_severity_map = {}
        for row in cursor.fetchall():
            state_name = row["state_name"]
            if state_name not in state_severity_map:
                state_severity_map[state_name] = {
                    "state": state_name,
                    "total_predictions": 0,
                    "severity_counts": {"1": 0, "2": 0, "3": 0, "4": 0}
                }
            sev_key = str(int(row["predicted_severity"]))
            count = int(row["prediction_count"])
            if sev_key in state_severity_map[state_name]["severity_counts"]:
                state_severity_map[state_name]["severity_counts"][sev_key] = count
            state_severity_map[state_name]["total_predictions"] += count

        state_severity = sorted(
            state_severity_map.values(),
            key=lambda item: (-item["total_predictions"], item["state"])
        )

        return {
            "success": True,
            "data_source": "RoadGuardAI prediction_history (model predictions, not verified real-world accident counts)",
            "total_predictions": total_predictions,
            "severity_counts": severity_counts,
            "state_wise": state_wise,
            "state_severity": state_severity
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Dashboard statistics error: {str(error)}"
        )

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()


app.mount("/", StaticFiles(directory=FRONTEND_DIR), name="frontend")
