from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    ping,
    me,
    login_view,
    logout_view,
    register_patient,
    csrf,
    UserViewSet,
    list_groups,
)

router = DefaultRouter()
router.register(r"users", UserViewSet, basename="accounts-users")

urlpatterns = [
    path("ping/", ping, name="accounts-ping"),
    path("me/", me, name="accounts-me"),
    path("login/", login_view, name="accounts-login"),
    path("logout/", logout_view, name="accounts-logout"),
    path("groups/", list_groups, name="accounts-groups"),
    path("register_patient/", register_patient, name="accounts-register-patient"),
    path("csrf/", csrf, name="accounts-csrf"),
    path("", include(router.urls)),
]


