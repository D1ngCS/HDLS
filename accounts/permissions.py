from rest_framework.permissions import BasePermission


class IsInGroups(BasePermission):
    def __init__(self, groups):
        super().__init__()
        self.required_groups = set(groups)

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        user_groups = set(user.groups.values_list("name", flat=True))
        return bool(self.required_groups & user_groups) or user.is_staff or user.is_superuser


class IsAdminOrPharmacist(IsInGroups):
    def __init__(self):
        super().__init__(["Admin", "Pharmacist"])


class IsDoctor(IsInGroups):
    def __init__(self):
        super().__init__(["Doctor"]) 

