from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ping, PatientViewSet, DoctorViewSet, PrescriptionViewSet

router = DefaultRouter()
router.register(r"patients", PatientViewSet, basename="patient")
router.register(r"doctors", DoctorViewSet, basename="doctor")
router.register(r"prescriptions", PrescriptionViewSet, basename="prescription")

urlpatterns = [
    path("ping/", ping, name="prescriptions-ping"),
    path("", include(router.urls)),
]


