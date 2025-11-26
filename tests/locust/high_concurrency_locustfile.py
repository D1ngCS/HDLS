"""Locust负载测试脚本：医院药品资源系统高并发场景

运行示例：
    locust -f tests/locust/high_concurrency_locustfile.py \
        --headless -u 120 -r 15 --run-time 15m \
        --host http://127.0.0.1:8000 \
        --csv reports/locust/high_concurrency

环境变量：
    LOCUST_ADMIN_USER / LOCUST_ADMIN_PASSWORD
    LOCUST_DOCTOR_USER / LOCUST_DOCTOR_PASSWORD
    LOCUST_PHARM_USER / LOCUST_PHARM_PASSWORD
    LOCUST_PATIENT_USER / LOCUST_PATIENT_PASSWORD
    LOCUST_SAMPLE_PATIENT_ID  (医生开方用，可选)
    LOCUST_SAMPLE_DOCTOR_ID   (医生开方用，可选)
    LOCUST_SAMPLE_DRUG_ID     (医生开方用，可选)
    LOCUST_SAMPLE_PRESCRIPTION_ID (药师发药用，可选)
"""

from __future__ import annotations

import os
import random
import json
from typing import Optional

from locust import HttpUser, task, between, events

CSRF_ENDPOINT = "/api/accounts/csrf/"
LOGIN_ENDPOINT = "/api/accounts/login/"
LOGOUT_ENDPOINT = "/api/accounts/logout/"


def _get_env(name: str, default: str) -> str:
    return os.environ.get(name, default)


class BaseRoleUser(HttpUser):
    wait_time = between(1, 3)
    username_env: str
    password_env: str
    username_default: str
    password_default: str = "123456"

    def on_start(self) -> None:
        self.csrf_token: Optional[str] = None
        self.login()

    def on_stop(self) -> None:
        if self.csrf_token:
            self.client.post(LOGOUT_ENDPOINT, headers={"X-CSRFToken": self.csrf_token})

    def login(self) -> None:
        resp = self.client.get(CSRF_ENDPOINT, name="GET csrf")
        csrftoken = resp.cookies.get("csrftoken")
        if not csrftoken:
            events.request_failure.fire(
                request_type="GET",
                name="csrf-token",
                response_time=resp.elapsed.total_seconds() * 1000,
                response_length=len(resp.content),
                exception=RuntimeError("未获取到CSRF Token"),
            )
            return
        self.csrf_token = csrftoken
        username = _get_env(self.username_env, self.username_default)
        password = _get_env(self.password_env, self.password_default)
        headers = {"X-CSRFToken": self.csrf_token}
        self.client.post(
            LOGIN_ENDPOINT,
            headers=headers,
            json={"username": username, "password": password},
            name=f"POST login ({username})",
        )

    def _post(self, url: str, data: dict, name: Optional[str] = None):
        if not self.csrf_token:
            return
        headers = {"X-CSRFToken": self.csrf_token}
        self.client.post(url, headers=headers, json=data, name=name)


class AdminUser(BaseRoleUser):
    username_env = "LOCUST_ADMIN_USER"
    password_env = "LOCUST_ADMIN_PASSWORD"
    username_default = "admin"

    @task(2)
    def list_users(self):
        self.client.get("/api/accounts/users/", name="GET users")

    @task(1)
    def list_drugs(self):
        self.client.get("/api/catalog/drugs/", name="GET drugs")

    @task(1)
    def list_audit(self):
        self.client.get("/api/audit/logs/", name="GET audit logs")


class DoctorUser(BaseRoleUser):
    username_env = "LOCUST_DOCTOR_USER"
    password_env = "LOCUST_DOCTOR_PASSWORD"
    username_default = "doctor_mm"

    @task(2)
    def view_pending_prescriptions(self):
        self.client.get("/api/prescriptions/?status=pending", name="GET doctor prescriptions")

    @task(1)
    def view_patients(self):
        self.client.get("/api/patients/", name="GET patients")

    @task(1)
    def create_prescription(self):
        patient_id = _get_env("LOCUST_SAMPLE_PATIENT_ID", "")
        doctor_profile_id = _get_env("LOCUST_SAMPLE_DOCTOR_ID", "")
        drug_id = _get_env("LOCUST_SAMPLE_DRUG_ID", "")
        if not (patient_id and doctor_profile_id and drug_id and self.csrf_token):
            return
        payload = {
            "prescription_number": f"AUTO-{random.randint(10000, 99999)}",
            "patient": int(patient_id),
            "doctor": int(doctor_profile_id),
            "diagnosis": "Locust Stress Test",
            "items": [
                {
                    "drug": int(drug_id),
                    "quantity_prescribed": random.randint(1, 3),
                    "dosage_instructions": "TID",
                    "duration_days": random.randint(3, 7),
                }
            ],
        }
        self._post("/api/prescriptions/", payload, name="POST create prescription")


class PharmacistUser(BaseRoleUser):
    username_env = "LOCUST_PHARM_USER"
    password_env = "LOCUST_PHARM_PASSWORD"
    username_default = "pharmacist_mm"

    @task(2)
    def view_inventory(self):
        self.client.get("/api/inventory/batches/", name="GET inventory batches")

    @task(1)
    def view_pending(self):
        self.client.get("/api/prescriptions/?status=pending", name="GET pending for dispense")

    @task(1)
    def dispense_sample(self):
        prescription_id = _get_env("LOCUST_SAMPLE_PRESCRIPTION_ID", "")
        if not (prescription_id and self.csrf_token):
            return
        payload = {"confirmation": "stress-test"}
        self._post(f"/api/prescriptions/{prescription_id}/dispense/", payload, name="POST dispense")


class PatientUser(BaseRoleUser):
    username_env = "LOCUST_PATIENT_USER"
    password_env = "LOCUST_PATIENT_PASSWORD"
    username_default = "patient_mm"

    @task(2)
    def view_my_prescriptions(self):
        self.client.get("/api/prescriptions/?mine=1", name="GET my prescriptions")

    @task(1)
    def view_profile(self):
        self.client.get("/api/patients/mine/", name="GET patient profile")


class MixedTrafficUser(BaseRoleUser):
    username_env = "LOCUST_PATIENT_USER"
    password_env = "LOCUST_PATIENT_PASSWORD"
    username_default = "patient_mm"

    @task(1)
    def browse_home(self):
        self.client.get("/", name="GET frontend index")

    @task(1)
    def catalog_search(self):
        q = random.choice(["", "A", "抗", "pain"])
        self.client.get(f"/api/catalog/drugs/?search={q}", name="GET catalog search")


# 注册自定义用户供 locust -f 调用

__all__ = [
    "AdminUser",
    "DoctorUser",
    "PharmacistUser",
    "PatientUser",
    "MixedTrafficUser",
]
