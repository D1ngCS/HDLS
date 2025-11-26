from django.http import JsonResponse
from django.contrib.auth import authenticate, login, logout
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from rest_framework import viewsets, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth.models import Group
from django.contrib.auth import get_user_model
from prescriptions.models import Patient
from django.db import transaction, IntegrityError
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie

from .serializers import UserSerializer


def ping(request):
    return JsonResponse({"app": "accounts", "status": "ok"})


@api_view(["GET"])
@permission_classes([AllowAny])
def me(request):
    user = request.user
    if user.is_authenticated:
        groups = list(user.groups.values_list("name", flat=True))
        return JsonResponse({
            "id": user.id,
            "username": user.username,
            "is_staff": user.is_staff,
            "is_superuser": user.is_superuser,
            "groups": groups,
        })
    return JsonResponse({"authenticated": False})


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    username = request.data.get("username")
    password = request.data.get("password")
    user = authenticate(request, username=username, password=password)
    if not user:
        return JsonResponse({"detail": "Invalid credentials"}, status=400)
    login(request, user)
    return JsonResponse({"ok": True})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request):
    logout(request)
    return JsonResponse({"ok": True})

@api_view(["POST"])
@permission_classes([AllowAny])
@transaction.atomic
def register_patient(request):
    """
    允许未登录用户注册患者账号：
    - 创建 Django User 并加入 Patient 组
    - 创建 Patient 记录（与业务患者表）
    - 自动登录
    """
    username = (request.data.get("username") or "").strip()
    password = request.data.get("password") or ""
    full_name = (request.data.get("full_name") or "").strip()
    patient_number = (request.data.get("patient_number") or "").strip()

    if not username or not password or not full_name:
        return JsonResponse({"detail": "username、password、full_name 为必填"}, status=400)

    User = get_user_model()
    if User.objects.filter(username=username).exists():
        return JsonResponse({"detail": "用户名已存在"}, status=400)

    user = User.objects.create_user(username=username, password=password)
    patient_group, _ = Group.objects.get_or_create(name="Patient")
    user.groups.add(patient_group)

    if not patient_number:
        now = timezone.now()
        patient_number = f"P{now.strftime('%Y%m%d%H%M%S')}{user.id}"

    try:
        Patient.objects.create(
            patient_number=patient_number,
            full_name=full_name,
            email=user.email or None,
            phone=None,
            portal_user=user,
            is_active=True,
        )
    except IntegrityError:
        # rollback user creation if patient record fails
        user.delete()
        return JsonResponse({"detail": "患者资料创建失败，请稍后再试"}, status=500)

    login(request, user)
    return JsonResponse({"ok": True, "patient_number": patient_number, "username": username})


@api_view(["GET"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf(request):
    # 仅用于向客户端发放 CSRF Cookie
    return JsonResponse({"ok": True})


class UserViewSet(viewsets.ModelViewSet):
    queryset = get_user_model().objects.all().order_by("id")
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAdminUser]


@api_view(["GET"])
@permission_classes([permissions.IsAdminUser])
def list_groups(request):
    names = list(Group.objects.order_by("name").values_list("name", flat=True))
    return Response(names)
