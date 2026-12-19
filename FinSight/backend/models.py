"""
FinSight Pydantic Data Models & Schemas
Compatible with Pydantic v2
"""

import math
from typing import List, Optional, Any, Dict, Literal
from pydantic import BaseModel, Field, field_validator

def _validate_positive_finite(value: float, field_name: str = "Amount") -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{field_name} must be a valid number.")
    num = float(value)
    if not math.isfinite(num) or num <= 0:
        raise ValueError(f"{field_name} must be a finite positive number greater than 0.")
    return num

# --- User & Authentication Schemas ---
class UserRegister(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    avatarInitials: Optional[str] = "US"

class AuthResponse(BaseModel):
    token: str
    user: UserResponse
    message: Optional[str] = "Authentication successful"

# --- Account Schemas ---
class AccountBase(BaseModel):
    institution: str
    logoText: Optional[str] = Field(None, alias="logo_text")
    type: str = "bank" # 'bank', 'credit', 'demat'
    subType: Optional[str] = Field(None, alias="sub_type")
    accountNumber: Optional[str] = Field(None, alias="account_number")
    fullNumber: Optional[str] = Field(None, alias="full_number")
    isMasked: Optional[bool] = Field(True, alias="is_masked")
    balance: float = 0.0
    creditLimit: Optional[float] = Field(0.0, alias="credit_limit")
    statusText: Optional[str] = Field("● Live Sync", alias="status_text")
    statusClass: Optional[str] = Field("live", alias="status_class")
    cardClass: Optional[str] = Field("card-hdfc", alias="card_class")
    badgeText: Optional[str] = Field(None, alias="badge_text")
    badgeClass: Optional[str] = Field(None, alias="badge_class")
    footerLeft: Optional[str] = Field(None, alias="footer_left")
    footerRight: Optional[str] = Field(None, alias="footer_right")
    rawCode: Optional[str] = Field(None, alias="raw_code")
    isCustom: Optional[bool] = Field(False, alias="is_custom")

    class Config:
        populate_by_name = True

class AccountCreate(AccountBase):
    id: Optional[str] = None

class AccountResponse(AccountBase):
    id: str

# --- Transaction Schemas ---
class TransactionBase(BaseModel):
    merchant: str
    desc: Optional[str] = None
    category: str = "Uncategorized"
    method: Optional[str] = "UPI"
    account: Optional[str] = "HDFC"
    accountId: Optional[str] = Field(None, alias="account_id")
    amount: float = Field(..., gt=0)
    type: Literal["expense", "income"] = "expense"
    date: Optional[str] = None
    month: Optional[str] = None
    status: Optional[str] = "Completed"
    icon: Optional[str] = "💳"
    iconClass: Optional[str] = Field("other-icon", alias="icon_class")

    @field_validator("type", mode="before")
    @classmethod
    def normalize_tx_type(cls, v):
        if isinstance(v, str):
            return v.strip().lower()
        return v

    @field_validator("amount")
    @classmethod
    def check_tx_amount(cls, v):
        return _validate_positive_finite(v, "Transaction amount")

    class Config:
        populate_by_name = True

class TransactionCreate(TransactionBase):
    id: Optional[str] = None

class TransactionResponse(TransactionBase):
    id: str

# --- Goal Schemas ---
class GoalBase(BaseModel):
    name: str
    category: str = "General"
    icon: Optional[str] = "🎯"
    color: Optional[str] = "teal"
    targetAmount: float = Field(..., alias="target_amount")
    currentAmount: Optional[float] = Field(0.0, alias="current_amount")
    targetDate: Optional[str] = Field(None, alias="target_date")
    createdDate: Optional[str] = Field(None, alias="created_date")
    description: Optional[str] = None

    class Config:
        populate_by_name = True

class GoalCreate(GoalBase):
    id: Optional[str] = None

class GoalUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    targetAmount: Optional[float] = Field(None, alias="target_amount")
    currentAmount: Optional[float] = Field(None, alias="current_amount")
    targetDate: Optional[str] = Field(None, alias="target_date")
    description: Optional[str] = None

    class Config:
        populate_by_name = True

class GoalContribute(BaseModel):
    amount: float = Field(..., gt=0)
    account: Optional[str] = "Liquid Funds"

    @field_validator("amount")
    @classmethod
    def check_goal_contrib_amount(cls, v):
        return _validate_positive_finite(v, "Contribution amount")

class GoalResponse(GoalBase):
    id: str

class GoalContributionResponse(BaseModel):
    id: str
    goalId: str = Field(..., alias="goal_id")
    goalName: str = Field(..., alias="goal_name")
    amount: float
    date: str
    account: str

    class Config:
        populate_by_name = True

# --- Transfer Schemas ---
class TransferCreate(BaseModel):
    fromName: str = Field(..., alias="from_name")
    toName: str = Field(..., alias="to_name")
    fromAccountId: Optional[str] = Field(None, alias="from_account_id")
    toAccountId: Optional[str] = Field(None, alias="to_account_id")
    amount: float = Field(..., gt=0)
    date: Optional[str] = None
    status: Optional[str] = "Completed"

    @field_validator("amount")
    @classmethod
    def check_transfer_amount(cls, v):
        return _validate_positive_finite(v, "Transfer amount")

    class Config:
        populate_by_name = True

class TransferResponse(TransferCreate):
    id: str

# --- Rule Schemas ---
class RuleBase(BaseModel):
    name: str
    category: str
    icon: Optional[str] = "🏷️"
    keywords: List[str]
    confidence: Optional[str] = "99.0%"
    active: Optional[bool] = True
    matches: Optional[int] = 0

class RuleCreate(RuleBase):
    id: Optional[str] = None

class RuleResponse(RuleBase):
    id: str

class RuleTestRequest(BaseModel):
    text: str

class RuleTestResponse(BaseModel):
    matched: bool
    category: Optional[str] = None
    ruleName: Optional[str] = None
    matchedKeyword: Optional[str] = None

# --- Gateway & Sync Stream ---
class GatewayResponse(BaseModel):
    id: str
    name: str
    handle: Optional[str] = None
    icon: Optional[str] = None
    desc: Optional[str] = None
    status: str = "Connected"
    txCount: Optional[Any] = Field(None, alias="tx_count")

    class Config:
        populate_by_name = True

class GatewayToggle(BaseModel):
    status: str

class SyncStreamItem(BaseModel):
    id: Optional[str] = None
    time: str
    gateway: str
    title: str
    status: str
    amount: str

# --- Insights ---
class InsightResponse(BaseModel):
    id: str
    title: Optional[str] = None
    content: str
    actionText: Optional[str] = Field(None, alias="action_text")
    actionToast: Optional[str] = Field(None, alias="action_toast")
    dismissed: bool = False

    class Config:
        populate_by_name = True

# --- Analytics Targets ---
class AnalyticsTargets(BaseModel):
    projectedCorpus: Optional[float] = Field(985000.0, alias="projected_corpus")
    targetDate: Optional[str] = Field("Dec 2026", alias="target_date")
    emergencyMonths: Optional[float] = Field(15.1, alias="emergency_months")
    monthlyTarget: Optional[float] = Field(35000.0, alias="monthly_target")
    timeframe: Optional[str] = "1Y"

    class Config:
        populate_by_name = True

# --- Scanner Schemas ---
class ScannerStateResponse(BaseModel):
    billsParsed: int = Field(..., alias="bills_parsed")
    totalExtracted: float = Field(..., alias="total_extracted")
    autoMatchRate: str = Field(..., alias="auto_match_rate")

    class Config:
        populate_by_name = True

class ScannerReceiptParseRequest(BaseModel):
    filename: str
    receiptType: Optional[str] = "shopping" # shopping, dining, utility, travel

class ScannerReceiptParseResponse(BaseModel):
    merchant: str
    amount: float
    category: str
    date: str
    suggestedAccount: str
    confidence: float
    items: List[Dict[str, Any]]

# --- Monthly Category Budgets ---
class BudgetUpsert(BaseModel):
    id: Optional[str] = None
    category: str
    label: Optional[str] = None
    icon: Optional[str] = "💳"
    monthlyLimit: float = Field(..., alias="monthly_limit", ge=0)
    alertThreshold: Optional[int] = Field(85, alias="alert_threshold", ge=10, le=100)

    class Config:
        populate_by_name = True

class BudgetBulkSave(BaseModel):
    budgets: List[BudgetUpsert]

class BudgetResponse(BaseModel):
    id: str
    category: str
    label: str
    icon: str
    monthlyLimit: float
    alertThreshold: int


