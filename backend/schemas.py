"""Pydantic request/response schemas."""
from typing import Literal, Optional

from pydantic import BaseModel, Field


class PassengerInput(BaseModel):
    Pclass: Literal[1, 2, 3] = Field(..., description="Passenger class (1, 2 or 3)")
    Sex: Literal["male", "female"]
    Age: float = Field(..., ge=0, le=100)
    SibSp: int = Field(0, ge=0, le=10, description="Siblings / spouses aboard")
    Parch: int = Field(0, ge=0, le=10, description="Parents / children aboard")
    Fare: float = Field(..., ge=0, le=600)
    Embarked: Literal["C", "Q", "S"]


class PredictRequest(BaseModel):
    model: str = Field(..., description="Model key, e.g. 'random_forest'")
    passenger: PassengerInput


class PredictResponse(BaseModel):
    model: str
    name: str
    prediction: int
    label: str
    score_kind: str
    probability: Optional[float] = None
    score: Optional[float] = None
    note: Optional[str] = None
