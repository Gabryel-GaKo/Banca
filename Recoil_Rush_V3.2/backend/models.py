from database import Base
from sqlalchemy import Column, Integer, String, JSON, ForeignKey


class User(Base):
  __tablename__ = "users"

  id = Column(Integer, primary_key=True, index=True)
  username = Column(String, unique=True, index=True, nullable=False)
  hashed_password = Column(String, nullable=False)

class Level(Base):
    __tablename__ = "levels"
    id = Column(Integer, primary_key=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    data = Column(JSON, nullable=False)
    updated = Column(Integer, nullable=False)


class Completion(Base):
    __tablename__ = "campaign_progress"
    owner_id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    stage = Column(Integer, primary_key=True)
    best_ticks = Column(Integer, nullable=False)
    fewest_deaths = Column(Integer, nullable=False)
