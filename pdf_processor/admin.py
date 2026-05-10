from django.contrib import admin

# Register your models here.
from pdf_processor.models import users, pdf_operations

class usersAdmin(admin.ModelAdmin):
    list_display = ('id','session_id','email','is_guest','first_name','last_name','password_hash','last_activity','created_at','role_as')
    
admin.site.register(users,usersAdmin)

class pdf_operationsAdmin(admin.ModelAdmin):
    list_display = ('id', 'user_id', 'feature_type', 'status', 'input_filename', 'created_at')
    
admin.site.register(pdf_operations, pdf_operationsAdmin)