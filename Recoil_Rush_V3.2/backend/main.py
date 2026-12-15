import secrets
import time
import bcrypt
from fastapi import FastAPI, Depends, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from database import Base, engine, get_db
from models import User, Level, Completion
from schemas import UserCreate, UserLogin

Base.metadata.create_all(bind=engine)
app = FastAPI(title="Recoil Rush")
app.add_middleware(CORSMiddleware, allow_origins=["null"] + [
    f"http://{host}:{port}" for host in ("localhost", "127.0.0.1")
    for port in (5500, 5501, 8080, 8000, 3000, 5173)
], allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH"], allow_headers=["Authorization", "Content-Type"])
sessions = {}

def credentials(user):
    name = user.username.strip()
    password = user.password.encode("utf-8")
    if not name or len(name) > 64:
        raise HTTPException(422, "Informe um usuário de até 64 caracteres.")
    if not user.password.strip() or len(password) > 72:
        raise HTTPException(422, "Informe uma senha de até 72 bytes.")
    return name, password

def start_session(user):
    now = time.monotonic()
    for key, (_, expiry) in list(sessions.items()):
        if expiry <= now:
            sessions.pop(key, None)
    token = secrets.token_urlsafe(32)
    sessions[token] = (user.username, now + 43200)
    return dict(id=user.id, username=user.username, token=token)

@app.post("/api/register")
def register(user: UserCreate, db: Session = Depends(get_db)):
    name, pw = credentials(user)
    row = User(username=name, hashed_password=bcrypt.hashpw(pw, bcrypt.gensalt()).decode())
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Esse usuário já existe. Clique em Entrar.")
    return start_session(row)

@app.post("/api/login")
def login(user: UserLogin, db: Session = Depends(get_db)):
    name, pw = credentials(user)
    row = db.query(User).filter_by(username=name).first()
    if not row or not bcrypt.checkpw(pw, row.hashed_password.encode()):
        raise HTTPException(401, "Usuário ou senha incorretos.")
    return start_session(row)

@app.get("/api/session")
def session(authorization: str = Header("")):
    key = authorization.removeprefix("Bearer ")
    name, expiry = sessions.get(key, (None, 0))
    if expiry <= time.monotonic():
        raise HTTPException(401, "Entre novamente.")
    return {"username": name}

@app.post("/api/logout")
def logout(authorization: str = Header("")):
    sessions.pop(authorization.removeprefix("Bearer "), None)
    return {"ok": True}


def owner_id(identity=Depends(session), db: Session = Depends(get_db)):
    user = db.query(User).filter_by(username=identity["username"]).first()
    if user is None:
        raise HTTPException(401, "Entre novamente.")
    return user.id


def owned_level(level_id: int, owner=Depends(owner_id), db: Session = Depends(get_db)):
    row = db.query(Level).filter_by(id=level_id, owner_id=owner).first()
    if row is None:
        raise HTTPException(404, "Fase não encontrada nesta conta.")
    return row


def level_name(data):
    name = data.get("name")
    if not isinstance(name, str) or not name.strip():
        raise HTTPException(422, "Informe o nome da fase.")
    return name.strip()


def validate_map(data):
    # Aceita rascunhos sem personagem. O jogo exige o personagem ao testar.
    objects = data.get("objects")
    if (data.get("format") != "recoil_rush_level_v1"
            or not isinstance(objects, list)
            or not all(type(data.get(k)) is int and data[k] > 0
                       for k in ("width", "height", "grid"))
            or (data["width"] // data["grid"] + 1) * (data["height"] // data["grid"] + 1) > 2000000):
        raise HTTPException(422, "Formato ou dimensões da fase inválidos.")
    for obj in objects:
        if (not isinstance(obj, dict)
                or obj.get("type") not in ("player", "block", "coin", "enemy", "killer", "boost", "exit")
                or not all(type(obj.get(k)) in (int, float) for k in ("x", "y"))):
            raise HTTPException(422, "Objeto inválido na fase.")
    if "objective" in data and data["objective"] not in ("coin", "enemy", "both"):
        raise HTTPException(422, "Objetivo inválido.")
    if sum(obj["type"] == "exit" for obj in objects) > 1:
        raise HTTPException(422, "Use apenas uma saída.")
    return {**data, "name": level_name(data)}


def record(row):
    return {"id": row.id, "updated": row.updated, "data": row.data}


def persist(db, row):
    row.updated = time.time_ns() // 1000000
    db.add(row)
    db.commit()
    return record(row)


@app.get("/api/levels")
def list_levels(owner=Depends(owner_id), db: Session = Depends(get_db)):
    rows = db.query(Level).filter_by(owner_id=owner).order_by(Level.updated.desc(), Level.id.desc())
    return [record(row) for row in rows]


@app.get("/api/levels/{level_id}")
def get_level(row=Depends(owned_level)):
    return record(row)


@app.post("/api/levels", status_code=201)
def create_level(data: dict, owner=Depends(owner_id), db: Session = Depends(get_db)):
    return persist(db, Level(owner_id=owner, data=validate_map(data)))


@app.put("/api/levels/{level_id}")
def update_level(data: dict, row=Depends(owned_level), db: Session = Depends(get_db)):
    row.data = validate_map(data)
    return persist(db, row)


@app.patch("/api/levels/{level_id}")
def rename_level(data: dict, row=Depends(owned_level), db: Session = Depends(get_db)):
    row.data = {**row.data, "name": level_name(data)}
    return persist(db, row)


@app.delete("/api/levels/{level_id}")
def delete_level(row=Depends(owned_level), db: Session = Depends(get_db)):
    db.delete(row)
    db.commit()
    return {"ok": True}


@app.get("/api/progress")
def progress(owner=Depends(owner_id), db: Session = Depends(get_db)):
    rows = db.query(Completion).filter_by(owner_id=owner).order_by(Completion.stage)
    return [dict(stage=r.stage, ticks=r.best_ticks, deaths=r.fewest_deaths) for r in rows]


@app.put("/api/progress/{stage}")
def complete(stage: int, data: dict, owner=Depends(owner_id), db: Session = Depends(get_db)):
    from sqlalchemy import func
    from sqlalchemy.dialects.sqlite import insert
    ticks, deaths = data.get("ticks"), data.get("deaths")
    if (stage not in range(4) or type(ticks) is not int or type(deaths) is not int
            or not 0 < ticks <= 2**31-1 or not 0 <= deaths <= ticks):
        raise HTTPException(422, "Resultado inválido.")
    stmt = insert(Completion).values(owner_id=owner, stage=stage,
                                     best_ticks=ticks, fewest_deaths=deaths)
    db.execute(stmt.on_conflict_do_update(
        index_elements=["owner_id", "stage"],
        set_={"best_ticks": func.min(Completion.best_ticks, ticks),
              "fewest_deaths": func.min(Completion.fewest_deaths, deaths)}))
    db.commit()
    return {"ok": True}
