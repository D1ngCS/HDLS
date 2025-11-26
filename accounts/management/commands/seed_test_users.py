from django.core.management.base import BaseCommand
from django.contrib.auth.models import User, Group


class Command(BaseCommand):
    help = "Create test groups and users for Admin/Doctor/Pharmacist/Patient"

    def handle(self, *args, **options):
        # Ensure groups
        group_names = ["Admin", "Doctor", "Pharmacist", "Patient"]
        groups = {}
        for name in group_names:
            group, _ = Group.objects.get_or_create(name=name)
            groups[name] = group
        self.stdout.write(self.style.SUCCESS("Groups ensured."))

        # Users to create: username, password, groups
        users = [
            ("admin", "123456", ["Admin"], True, True),  # if exists, keep
            ("doctor_test", "123456", ["Doctor"], False, False),
            ("pharmacist_test", "123456", ["Pharmacist"], False, False),
            ("patient_test", "123456", ["Patient"], False, False),
        ]

        for username, password, group_list, is_staff, is_superuser in users:
            user, created = User.objects.get_or_create(username=username)
            # set password each run to make idempotent and known
            user.is_staff = is_staff or user.is_staff
            user.is_superuser = is_superuser or user.is_superuser
            if created:
                user.set_password(password)
                user.email = f"{username}@example.com"
                user.first_name = username.split("_")[0].title()
                user.last_name = "Test"
                user.save()
            else:
                # Update password to ensure known test credentials
                user.set_password(password)
                user.save()

            # Assign groups (clear others only for non-admin tests)
            for g in group_list:
                user.groups.add(groups[g])

            self.stdout.write(self.style.SUCCESS(
                f"User ensured: {username} (groups: {', '.join(group_list)})"
            ))

        self.stdout.write(self.style.SUCCESS("Test users and groups are ready."))


