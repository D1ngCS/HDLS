from .models import AuditLog


def write_audit(user, action: str, table: str = None, record_id: int = None, old=None, new=None, request=None):
    ip = None
    ua = None
    if request is not None:
        ip = request.META.get("REMOTE_ADDR")
        ua = request.META.get("HTTP_USER_AGENT")
    AuditLog.objects.create(
        user=user if getattr(user, "is_authenticated", False) else None,
        action=action,
        table_name=table,
        record_id=record_id,
        old_values=old,
        new_values=new,
        ip_address=ip,
        user_agent=ua,
    )

