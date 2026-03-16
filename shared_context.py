from contextvars import ContextVar

# This shared ContextVar will hold the UID of the current user during a WebSocket session.
# Tools can read this to provide a personalized experience (e.g., Firestore document ID).
current_user_id: ContextVar[str] = ContextVar("current_user_id", default="web_user")
