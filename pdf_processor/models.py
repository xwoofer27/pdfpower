from django.db import models

# Create your models here.
class users(models.Model):
    session_id=models.CharField(max_length=125)
    email=models.CharField(max_length=255)
    is_guest=models.BooleanField()
    first_name=models.CharField(max_length=100)
    last_name=models.CharField(max_length=100)
    password_hash=models.CharField(max_length=255)
    last_activity=models.DateTimeField()
    created_at=models.DateTimeField()
    last_login = models.DateTimeField(null=True, blank=True)
    role_as = models.IntegerField(default=0) # 0 for user, 1 for admin


class pdf_operations(models.Model):
    user=models.ForeignKey(users, on_delete=models.CASCADE, null=True, blank=True)
    feature_type=models.CharField(max_length=30)
    status=models.CharField(max_length=20)
    input_filename=models.CharField(max_length=255)
    input_size=models.IntegerField()
    output_size=models.IntegerField()
    created_at=models.DateTimeField()
    time_taken=models.TimeField()
    metadata=models.JSONField()
