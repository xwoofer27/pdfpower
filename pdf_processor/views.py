import io
import time
import uuid
import json
import base64
import os
import hashlib
import zipfile
import tempfile
import pythoncom
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.http import FileResponse, JsonResponse
from django.shortcuts import render, redirect
from pdf2image import convert_from_path
from pdf2image import convert_from_bytes
from django.http import HttpResponse
import pikepdf 
from PIL import Image
from pypdf import PdfReader, PdfWriter
import win32com.client
import pdfplumber 
import re
import secrets
from datetime import datetime, timezone, timedelta
from django.db.models import Count
from django.contrib.auth.hashers import make_password, check_password
from .models import users, pdf_operations
from datetime import time as dt_time
# Create your views here.
def display(request):
    return HttpResponse("Testing 1 2 3")

def log_pdf_operation(request, feature_type, status, input_filename, input_size, output_size, start_time, metadata=None):
    """Helper function to record all file processing attempts to the database."""
    try:
        elapsed = time.time() - start_time
        hours, rem = divmod(elapsed, 3600)
        minutes, seconds = divmod(rem, 60)
        time_taken_obj = dt_time(int(hours), int(minutes), int(seconds), int((elapsed % 1) * 1000000))
        
        user_id = request.session.get('user_id')
        user_instance = users.objects.get(id=user_id) if user_id else None
        
        op = pdf_operations(
            user=user_instance,
            feature_type=feature_type,
            status=status,
            input_filename=str(input_filename)[:255],
            input_size=input_size,
            output_size=output_size,
            created_at=datetime.now(timezone.utc),
            time_taken=time_taken_obj,
            metadata=metadata or {}
        )
        op.save()
    except Exception as e:
        print(f"Failed to log operation: {e}")

PAGE_SIZES = {
    'A4': (595, 842),
    'Letter': (612, 792),
    'Legal': (612, 1008),
    'A3': (842, 1191),
    'A5': (420, 595),
}

def homepage(request):
    context = {'active_page': 'index'}
    return render(request,"homepage.html", context)

def split_page(request):
    context = {'active_page': 'split'}
    return render(request,"split-page.html", context)

def split_pdf_process(request):
    if request.method  == 'POST':
        start_time = time.time()
        uploaded_file=request.FILES.get('pdf_file')
        page_range=request.POST.get('range')
        pages=request.POST.get('pages')
        interval=request.POST.get('every')
        output_format=request.POST.get('output_format', 'pdf').lower().strip()
        if not output_format:
            output_format = 'pdf'
            
        if output_format == 'image': 
            output_format = 'png'
        print(f"DEBUG: Full POST data: {request.POST}") # See exactly what is sent
        print(f"DEBUG: Received output_format='{output_format}'") # Debugging line
        compress_zip_raw = request.POST.get('compress_zip', 'false')
        compression_level = request.POST.get('compression_level', 'none').lower().strip()
        compress_zip = str(compress_zip_raw).lower() in ('true', 'on', '1')
        print(f"DEBUG:Is zip enabled='{compress_zip}' ")#debugging line
        if not uploaded_file:
            return JsonResponse({'error':'no file uploaded'}, status=400)
        
        output_total_size = 0
        # Use pikepdf to allow reusable compression
        pdf = pikepdf.Pdf.open(uploaded_file)
        total_pages = len(pdf.pages)
        
        pages_to_keep=set()
        try:
            #handle range
            if page_range:
                start, end=map(int,page_range.split('-'))
                for i in range(start-1, min(end, total_pages)):
                    pages_to_keep.add(i)
            if pages:
                for p in pages.split(','):
                    page_num=int(p.strip())-1
                    if 0<=page_num<total_pages:
                        pages_to_keep.add(page_num)
            if interval:
                step=int(interval)
                for i in range(0,total_pages,step):
                    pages_to_keep.add(i)
            
            # Default to all pages if no specific selection is made
            if not pages_to_keep:
                pages_to_keep = set(range(total_pages))
            #creating new pdf
            #sorting to ensure correct order
            output_filename = f"split_{uuid.uuid4().hex[:8]}"
            file_urls = []
            
            if output_format == 'pdf':
                dst = pikepdf.Pdf.new()
                for page_index in sorted(list(pages_to_keep)):
                    dst.pages.append(pdf.pages[page_index])
                
                # Use the reusable compression helper
                buffer = compress_pdf_helper(dst, compression_level)
                
                output_total_size += len(buffer.getvalue())
                path = default_storage.save(f"{output_filename}.pdf", ContentFile(buffer.getvalue()))
                file_urls.append(default_storage.url(path))
                
            elif output_format == 'png':
                uploaded_file.seek(0)
                file_bytes = uploaded_file.read()
                sorted_indices = sorted(list(pages_to_keep))
                filter_images = []
                valid_indices = []
                
                # Optimization: Convert only requested pages to save memory
                for i in sorted_indices:
                    # pdf2image uses 1-based indexing
                    page_imgs = convert_from_bytes(file_bytes, first_page=i+1, last_page=i+1)
                    if page_imgs:
                        filter_images.append(page_imgs[0])
                        valid_indices.append(i)

                if not filter_images:
                    return JsonResponse({'error': 'No images generated. Ensure Poppler is installed on the server.'}, status=500)

                if compress_zip:
                    zip_buffer=io.BytesIO()
                    with zipfile.ZipFile(zip_buffer,'w', zipfile.ZIP_DEFLATED) as zip_file:
                        for i, img in enumerate(filter_images):
                            img_byte_arr=io.BytesIO()
                            img.save(img_byte_arr, format='PNG')
                            # Use original page number for filename
                            page_num = valid_indices[i] + 1
                            zip_file.writestr(f"page_{page_num}.png", img_byte_arr.getvalue())
                    zip_buffer.seek(0)
                    
                    output_total_size = len(zip_buffer.getvalue())
                    path = default_storage.save(f"{output_filename}.zip", ContentFile(zip_buffer.getvalue()))
                    file_urls.append(default_storage.url(path))
                else:
                    for i, img in enumerate(filter_images):
                        img_buffer = io.BytesIO()
                        img.save(img_buffer, format='PNG')
                        img_buffer.seek(0)
                        
                        page_num = valid_indices[i] + 1
                        if len(filter_images) > 1:
                            fname = f"{output_filename}_page_{page_num}.png"
                        else:
                            fname = f"{output_filename}.png"
                            
                        output_total_size += len(img_buffer.getvalue())
                        path = default_storage.save(fname, ContentFile(img_buffer.getvalue()))
                        file_urls.append(default_storage.url(path))

            log_pdf_operation(request, 'split', 'success', uploaded_file.name, uploaded_file.size, output_total_size, start_time, {'total_pages': total_pages})
            return JsonResponse({
                'success': True,
                'download_urls': file_urls,
                'total_pages': total_pages,
                'files_count': len(pages_to_keep),
                'processing_time': f"{time.time() - start_time:.2f}s"
            })

        except Exception as e:
            log_pdf_operation(request, 'split', 'failed', request.FILES.get('pdf_file').name if request.FILES.get('pdf_file') else 'unknown', request.FILES.get('pdf_file').size if request.FILES.get('pdf_file') else 0, 0, start_time, {'error': str(e)})
            return JsonResponse({'error': str(e)},status=500)
    return JsonResponse({'error': 'Invalid request'}, status=405)
            
def compress_pdf_helper(pdf_obj, level):
    buffer = io.BytesIO()
    kwargs = {}
    
    if level == 'low':
        kwargs = {'compress_streams': True}
    elif level == 'medium':
        kwargs = {'compress_streams': True, 'recompress_flate': True}
    elif level == 'high':
        kwargs = {
            'compress_streams': True, 
            'recompress_flate': True, 
            'object_stream_mode': pikepdf.ObjectStreamMode.generate
        }
        
    pdf_obj.save(buffer, **kwargs)
    buffer.seek(0)
    return buffer

def count_pages(request):
    if request.method == 'POST':
        file = request.FILES.get('file')
        if file:
            try:
                pdf = pikepdf.Pdf.open(file)
                return JsonResponse({'pages': len(pdf.pages)})
            except Exception:
                return JsonResponse({'pages': '?'})
    return JsonResponse({'error': 'Invalid request'}, status=400)

def merge_page(request):
    return render(request,"merge-page.html")

def merge_pdf_process(request):
    if request.method == 'POST':
        try:
            start_time = time.time()
            merge_mode = request.POST.get('merge_mode')
            output_name = request.POST.get('output_name')
            page_range = request.POST.get('range')
            
            # Check for remove_duplicates flag from JS
            remove_duplicates = request.POST.get('remove_duplicates') == 'true'
            compression_level = request.POST.get('compression_level', 'none').lower().strip()
            
            # Correctly fetch files from request.FILES
            files = request.FILES.getlist("files")
            
            if not files:
                return JsonResponse({'error':'no file uploaded'}, status=400)
            
            input_filename = files[0].name + (f" (+{len(files)-1} others)" if len(files) > 1 else "")
            input_total_size = sum(f.size for f in files)
            # Initialize pikepdf
            pdf = pikepdf.Pdf.new()
            seen_hashes = set()
            
            for f in files:
                # Open uploaded file with pikepdf
                src = pikepdf.Pdf.open(f)
                pages_to_process = []
                
                # Determine pages based on merge_mode
                if merge_mode == 'first':
                    if len(src.pages) > 0:
                        pages_to_process.append(src.pages[0])
                elif merge_mode == 'last':
                    if len(src.pages) > 0:
                        pages_to_process.append(src.pages[-1])
                elif merge_mode == 'range' and page_range:
                    try:
                        if '-' in page_range:
                            start, end = map(int, page_range.split('-'))
                            # 1-based index to 0-based slice
                            pages_to_process.extend(src.pages[max(0, start-1):end])
                        else:
                            # Single page
                            p_idx = int(page_range) - 1
                            if 0 <= p_idx < len(src.pages):
                                pages_to_process.append(src.pages[p_idx])
                    except (ValueError, IndexError):
                        pass
                else:
                    # Default 'full'
                    pages_to_process.extend(src.pages)
                
                for page in pages_to_process:
                    if remove_duplicates:
                        # Hash the content stream to detect duplicates
                        content = page.get_contents() or b""
                        page_hash = hashlib.md5(content).hexdigest()
                        if page_hash not in seen_hashes:
                            seen_hashes.add(page_hash)
                            pdf.pages.append(page)
                    else:
                        pdf.pages.append(page)
            
            # Generate output filename
            if not output_name:
                output_name = f"merged_{uuid.uuid4().hex[:8]}.pdf"
            elif not output_name.lower().endswith('.pdf'):
                output_name += '.pdf'
                
            # Save to buffer
            buffer = compress_pdf_helper(pdf, compression_level)
            
            output_size = len(buffer.getvalue())
            path = default_storage.save(output_name, ContentFile(buffer.getvalue()))
            
            log_pdf_operation(request, 'merge', 'success', input_filename, input_total_size, output_size, start_time, {'files_count': len(files), 'total_pages': len(pdf.pages)})
            return JsonResponse({
                'success': True,
                'download_url': default_storage.url(path),
                'filename': output_name,
                'total_pages': len(pdf.pages),
                'processing_time': f"{time.time() - start_time:.2f}s"
            })
        except Exception as e:
            log_pdf_operation(request, 'merge', 'failed', 'multiple files', 0, 0, start_time if 'start_time' in locals() else time.time(), {'error': str(e)})
            return JsonResponse({'error': str(e)}, status=500)
    return JsonResponse({'error': 'Invalid request'}, status=405)

def imagetopdf_page(request):
    return render(request,"imagetopdf_page.html")


def imagetopdf_process(request):
    if request.method == "POST":
        try:
            start_time = time.time()
            # 1. Parse JSON data from request body
            data = json.loads(request.body)
            options = data.get('options', {})
            images_data = data.get('images', [])

            if not images_data:
                return JsonResponse({'error': 'No images provided'}, status=400)

            input_filename = images_data[0].get('name', 'image') + (f" (+{len(images_data)-1} others)" if len(images_data) > 1 else "")
            input_total_size = sum(len(img.get('dataUrl', '')) for img in images_data)
            # 2. Get all options from frontend with defaults
            page_size_name = options.get('pageSize', 'A4')
            orientation = options.get('orientation', 'portrait')
            margin = int(options.get('margins', 10))
            scaling = options.get('scaling', 'fit')
            color_mode = options.get('colorMode', 'color')
            merge_single = options.get('mergeSingle', 'yes') == 'yes'
            filename = options.get('outputName', 'converted.pdf')
            
            # Map quality setting to integer
            quality_setting = options.get('quality', 'medium')
            quality_map = {'high': 100, 'medium': 90, 'low': 70}
            # Default to 90 if unknown
            save_quality = quality_map.get(quality_setting, 90)
            
            # Use lossless compression for high quality
            use_lossless = quality_setting == 'high'

            # 3. Prepare page dimensions based on options
            page_width, page_height = PAGE_SIZES.get(page_size_name, PAGE_SIZES['A4'])
            if orientation == 'landscape':
                page_width, page_height = page_height, page_width
            
            target_width = page_width - (2 * margin)
            target_height = page_height - (2 * margin)

            # 4. Process each image
            processed_images = []
            for img_item in images_data:
                # Handle Base64 image data: "data:image/jpeg;base64,/9j/4AA..."
                if 'dataUrl' in img_item:
                    header, encoded = img_item['dataUrl'].split(';base64,')
                    img_bytes = base64.b64decode(encoded)
                    image = Image.open(io.BytesIO(img_bytes))

                    # Handle color mode
                    if color_mode == 'grayscale':
                        image = image.convert('L')
                    elif image.mode not in ['RGB', 'L']:
                        image = image.convert('RGB')

                    # Handle scaling to fit within margins
                    img_w, img_h = image.size
                    if scaling == 'stretch':
                        resized_img = image.resize((int(target_width), int(target_height)), Image.Resampling.LANCZOS)
                    else:  # Default is 'fit'
                        ratio = min(target_width / img_w, target_height / img_h)
                        new_w = int(img_w * ratio)
                        new_h = int(img_h * ratio)
                        resized_img = image.resize((new_w, new_h), Image.Resampling.LANCZOS)

                    # Create a new blank page and paste the resized image, effectively applying margins and centering
                    page_img = Image.new(image.mode, (page_width, page_height), (255, 255, 255) if image.mode == 'RGB' else 255)
                    paste_x = (page_width - resized_img.width) // 2
                    paste_y = (page_height - resized_img.height) // 2
                    page_img.paste(resized_img, (paste_x, paste_y))
                    
                    processed_images.append(page_img)

            if not processed_images:
                return JsonResponse({'error': 'Failed to process any images'}, status=400)

            # 5. Generate output file (Single PDF or ZIP)
            if merge_single:
                output_buffer = io.BytesIO()
                # Convert images to RGB for consistent PDF rendering
                rgb_images = []
                for img in processed_images:
                    if img.mode != 'RGB':
                        rgb_img = Image.new('RGB', img.size, (255, 255, 255))
                        rgb_img.paste(img)
                        rgb_images.append(rgb_img)
                    else:
                        rgb_images.append(img)
                
                # Save PDF with high quality settings
                rgb_images[0].save(
                    output_buffer, 
                    format='PDF', 
                    save_all=True, 
                    append_images=rgb_images[1:],
                    quality=save_quality,
                    optimize=False  # Prevent aggressive compression
                )
                output_buffer.seek(0)
                log_pdf_operation(request, 'imagetopdf', 'success', input_filename, input_total_size, len(output_buffer.getvalue()), start_time, {'images_count': len(images_data)})
                response = HttpResponse(output_buffer.getvalue(), content_type='application/pdf')
                response['Content-Disposition'] = f'attachment; filename="{filename}"'
                return response
            else: # Create a ZIP of individual PDFs
                zip_buffer = io.BytesIO()
                with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
                    for i, img in enumerate(processed_images):
                        # Convert to RGB for consistent rendering
                        if img.mode != 'RGB':
                            rgb_img = Image.new('RGB', img.size, (255, 255, 255))
                            rgb_img.paste(img)
                        else:
                            rgb_img = img
                        
                        pdf_buffer = io.BytesIO()
                        rgb_img.save(
                            pdf_buffer, 
                            format='PDF', 
                            quality=save_quality,
                            optimize=False  # Prevent aggressive compression
                        )
                        original_name = images_data[i].get('name', f'image_{i+1}')
                        pdf_filename = os.path.splitext(original_name)[0] + '.pdf'
                        zip_file.writestr(pdf_filename, pdf_buffer.getvalue())
                zip_buffer.seek(0)
                log_pdf_operation(request, 'imagetopdf', 'success', input_filename, input_total_size, len(zip_buffer.getvalue()), start_time, {'images_count': len(images_data)})
                response = HttpResponse(zip_buffer.getvalue(), content_type='application/zip')
                response['Content-Disposition'] = f'attachment; filename="{filename}"'
                return response

        except Exception as e:
            log_pdf_operation(request, 'imagetopdf', 'failed', 'images', 0, 0, start_time if 'start_time' in locals() else time.time(), {'error': str(e)})
            print(f"Error in imagetopdf: {e}")
            return JsonResponse({'error': str(e)}, status=500)
            
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def lockpdf_page(request):
    context = {'active_page': 'lock'}
    return render(request,"lock-page.html", context)

def compress_page(request):
    context = {'active_page': 'compress'}
    return render(request,"compress-page.html", context)

def format_file_size(size):
    for unit in ['Bytes', 'KB', 'MB', 'GB']:
        if size < 1024.0:
            return f"{size:.2f} {unit}"
        size /= 1024.0
    return f"{size:.2f} TB"

def lock_pdf_process(request):
    if request.method == "POST":
        try:
            start_time = time.time()
            uploaded_file = request.FILES.get("pdf_file")
            if not uploaded_file:
                return JsonResponse({'error': 'No file uploaded'}, status=400)

            user_password = request.POST.get("user_password", "")
            owner_password = request.POST.get("owner_password", "")
            encrypt_level = request.POST.get("encryption_level", "128")
            output_name = request.POST.get("output_name", "protected-document.pdf")

            # Helper to parse boolean strings
            def get_perm(name):
                return request.POST.get(name) == 'true'

            # Construct permissions using pikepdf.Permissions object
            # This ensures compatibility with versions where Permissions is a named tuple
            permissions = pikepdf.Permissions(
                print_highres=get_perm("perm_print"),
                print_lowres=get_perm("perm_print"),
                extract=get_perm("perm_copy"),
                modify_other=get_perm("perm_modify"),
                modify_annotation=get_perm("perm_annotations"),
                modify_form=get_perm("perm_forms"),
                accessibility=get_perm("perm_accessibility")
            )

            # Determine encryption revision
            r_val = 6 if encrypt_level == '256' else 2 if encrypt_level == '40' else 4

            pdf = pikepdf.Pdf.open(uploaded_file)
            enc = pikepdf.Encryption(user=user_password, owner=owner_password, allow=permissions, R=r_val)
            
            output_buffer = io.BytesIO()
            pdf.save(output_buffer, encryption=enc)
            file_size = output_buffer.tell()
            output_buffer.seek(0)

            if not output_name.endswith('.pdf'): output_name += '.pdf'
            path = default_storage.save(output_name, ContentFile(output_buffer.getvalue()))

            log_pdf_operation(request, 'lock', 'success', uploaded_file.name, uploaded_file.size, file_size, start_time)
            return JsonResponse({
                'success': True,
                'download_url': default_storage.url(path),
                'filename': output_name,
                'file_size': format_file_size(file_size),
                'processing_time': f"{time.time() - start_time:.2f}s"
            })
        except Exception as e:
            log_pdf_operation(request, 'lock', 'failed', request.FILES.get('pdf_file').name if request.FILES.get('pdf_file') else 'unknown', request.FILES.get('pdf_file').size if request.FILES.get('pdf_file') else 0, 0, start_time if 'start_time' in locals() else time.time(), {'error': str(e)})
            print(f"Error in lockingpdf: {e}")
            return JsonResponse({'error': str(e)}, status=500)
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def compress_pdf_process(request):
    if request.method == "POST":
        try:
            start_time = time.time()
            uploaded_file = request.FILES.get("pdf_file")
            if not uploaded_file:
                return JsonResponse({'error': 'No file uploaded'}, status=400)
            
            # Get options
            level = request.POST.get('compression_level', 'medium')
            remove_metadata = request.POST.get('remove_metadata') == 'true'
            output_name = request.POST.get('output_name', 'compressed.pdf')

            # Image options
            image_quality = int(request.POST.get('image_quality', 75))
            downscale_images = request.POST.get('downscale_images') == 'true'
            grayscale = request.POST.get('grayscale') == 'true'

            # Font and web options
            compress_fonts = request.POST.get('compress_fonts') == 'true'
            optimize_web = request.POST.get('optimize_web') == 'true'

            
            # Open PDF
            pdf = pikepdf.Pdf.open(uploaded_file)
            
            # Apply operations
            if remove_metadata:
                del pdf.docinfo
                # Also try to remove XMP metadata if present
                if '/Metadata' in pdf.Root:
                    del pdf.Root.Metadata

            # Image processing (basic - requires more advanced logic for full implementation)
            if grayscale or downscale_images or image_quality != 75:
                # This is a placeholder; advanced image manipulation needs more complex code
                # Extract images, process with PIL, then replace them in the PDF
                # Requires looping through objects, identifying images, decoding, re-encoding, etc.
                print("Warning: Image processing options are not fully implemented.")

            # Compress fonts (This may require custom logic depending on the fonts)
            if compress_fonts:
                # Note: pikepdf does not have a native font compression method.
                # Full font subsetting requires a dedicated tool like Ghostscript.
                print("Warning: Font compression is not natively supported by pikepdf in this manner.")
            
            # Optimize for web (Linearization)
            if optimize_web:
                try:
                    pdf.optimize()
                except:
                    print("Unable to optimize for web")

            # Map level to pikepdf settings
            save_kwargs = {}
            if level == 'low':
                save_kwargs = {'compress_streams': True}
            elif level == 'medium':
                save_kwargs = {'compress_streams': True, 'recompress_flate': True}
            elif level == 'high':
                save_kwargs = {
                    'compress_streams': True, 
                    'recompress_flate': True, 
                    'object_stream_mode': pikepdf.ObjectStreamMode.generate
                }
            
            output_buffer = io.BytesIO()
            pdf.save(output_buffer, **save_kwargs)
            file_size = output_buffer.tell()
            output_buffer.seek(0)
            
            # Calculate reduction
            original_size = uploaded_file.size
            reduction = 0
            if original_size > 0:
                reduction = int((1 - (file_size / original_size)) * 100)

            if not output_name.endswith('.pdf'): output_name += '.pdf'
            path = default_storage.save(output_name, ContentFile(output_buffer.getvalue()))

            log_pdf_operation(request, 'compress', 'success', uploaded_file.name, uploaded_file.size, file_size, start_time, {'reduction': reduction})
            return JsonResponse({
                'success': True,
                'download_url': default_storage.url(path),
                'filename': output_name,
                'file_size': format_file_size(file_size),
                'original_size': format_file_size(original_size),
                'reduction': f"{reduction}%",
                'processing_time': f"{time.time() - start_time:.2f}s"
            })

        except Exception as e:
            log_pdf_operation(request, 'compress', 'failed', request.FILES.get('pdf_file').name if request.FILES.get('pdf_file') else 'unknown', request.FILES.get('pdf_file').size if request.FILES.get('pdf_file') else 0, 0, start_time if 'start_time' in locals() else time.time(), {'error': str(e)})
            print(f"Error in compress_pdf: {e}")
            return JsonResponse({'error': str(e)}, status=500)
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def unlockpdf_page(request):
    context = {'active_page': 'unlock'}
    return render(request,"unlock-page.html", context)

def unlock_pdf_process(request):
    if request.method == "POST":
        try:
            start_time = time.time()
            uploaded_file = request.FILES.get("pdf_file")
            if not uploaded_file:
                return JsonResponse({'error': 'No file uploaded'}, status=400)

            password = request.POST.get("password", "")
            output_name = request.POST.get("output_name", "unlocked-document.pdf")

            # Open with pikepdf (handles decryption)
            pdf = pikepdf.Pdf.open(uploaded_file, password=password)
            
            output_buffer = io.BytesIO()
            # Saving without encryption argument removes security
            pdf.save(output_buffer)
            file_size = output_buffer.tell()
            output_buffer.seek(0)

            if not output_name.endswith('.pdf'):
                output_name += '.pdf'
                
            path = default_storage.save(output_name, ContentFile(output_buffer.getvalue()))

            log_pdf_operation(request, 'unlock', 'success', uploaded_file.name, uploaded_file.size, file_size, start_time)
            return JsonResponse({
                'success': True,
                'download_url': default_storage.url(path),
                'filename': output_name,
                'file_size': format_file_size(file_size),
                'processing_time': f"{time.time() - start_time:.2f}s"
            })
        except pikepdf.PasswordError:
            log_pdf_operation(request, 'unlock', 'failed', uploaded_file.name, uploaded_file.size, 0, start_time, {'error': 'Incorrect password'})
            return JsonResponse({'error': 'Incorrect password provided.'}, status=400)
        except Exception as e:
            log_pdf_operation(request, 'unlock', 'failed', request.FILES.get('pdf_file').name if request.FILES.get('pdf_file') else 'unknown', request.FILES.get('pdf_file').size if request.FILES.get('pdf_file') else 0, 0, start_time if 'start_time' in locals() else time.time(), {'error': str(e)})
            print(f"Error in unlock_pdf_process: {e}")
            return JsonResponse({'error': str(e)}, status=500)
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def docxtopdf_page(request):
    context = {'active_page': 'docxtopdf'}
    return render(request,"docxtopdf-page.html", context)

def docxtopdf_process(request):
    if request.method == "POST":
        temp_docx_path = None
        temp_pdf_path = None
        doc = None
        word = None
        
        try:
            start_time = time.time()
            uploaded_file = request.FILES.get("docx_file")
            if not uploaded_file:
                return JsonResponse({'error': 'No file uploaded'}, status=400)
            
            # Get options
            output_name = request.POST.get('output_name', 'converted.pdf')
            page_size_opt = request.POST.get('page_size', 'Auto')
            orientation_opt = request.POST.get('orientation', 'auto')
            embed_fonts_opt = request.POST.get('embed_fonts', 'yes')
            bookmarks_opt = request.POST.get('bookmarks', 'yes')
            image_quality_opt = request.POST.get('image_quality', 'medium')

            # Initialize COM for this thread (required for Django dev server)
            pythoncom.CoInitialize()
            
            # Create a temp file for input because Word needs an absolute path
            fd, temp_docx_path = tempfile.mkstemp(suffix='.docx')
            os.close(fd)
            
            with open(temp_docx_path, 'wb+') as destination:
                for chunk in uploaded_file.chunks():
                    destination.write(chunk)
            
            temp_pdf_path = os.path.splitext(temp_docx_path)[0] + ".pdf"
            
            word = win32com.client.Dispatch("Word.Application")
            word.Visible = False
            
            doc = word.Documents.Open(temp_docx_path)
            
            # Constants for Word
            wdPaperA4, wdPaperLetter, wdPaperLegal, wdPaperA3, wdPaperA5 = 7, 2, 4, 6, 11
            wdOrientPortrait, wdOrientLandscape = 0, 1
            wdExportFormatPDF = 17
            wdExportOptimizeForPrint, wdExportOptimizeForOnScreen = 0, 1
            wdExportCreateNoBookmarks, wdExportCreateHeadingBookmarks = 0, 1
            
            # Apply Options
            if page_size_opt != 'Auto':
                size_map = {'A4': wdPaperA4, 'Letter': wdPaperLetter, 'Legal': wdPaperLegal, 'A3': wdPaperA3, 'A5': wdPaperA5}
                if page_size_opt in size_map:
                    doc.PageSetup.PaperSize = size_map[page_size_opt]
            
            if orientation_opt != 'auto':
                doc.PageSetup.Orientation = wdOrientLandscape if orientation_opt == 'landscape' else wdOrientPortrait
            
            if embed_fonts_opt == 'yes':
                doc.EmbedTrueTypeFonts = True
                
            create_bookmarks = wdExportCreateHeadingBookmarks if bookmarks_opt == 'yes' else wdExportCreateNoBookmarks
            optimize_for = wdExportOptimizeForOnScreen if image_quality_opt == 'low' else wdExportOptimizeForPrint
            
            # Export to PDF
            doc.ExportAsFixedFormat(
                OutputFileName=temp_pdf_path,
                ExportFormat=wdExportFormatPDF,
                OpenAfterExport=False,
                OptimizeFor=optimize_for,
                CreateBookmarks=create_bookmarks,
                DocStructureTags=True
            )
            
            doc.Close(SaveChanges=False)
            doc = None
            
            # Read generated PDF
            if os.path.exists(temp_pdf_path):
                with open(temp_pdf_path, 'rb') as f:
                    pdf_content = f.read()
                
                # Get page count using pikepdf
                try:
                    pdf_reader = pikepdf.Pdf.open(io.BytesIO(pdf_content))
                    page_count = len(pdf_reader.pages)
                except:
                    page_count = '?'
                
                if not output_name.endswith('.pdf'):
                    output_name += '.pdf'
                
                path = default_storage.save(output_name, ContentFile(pdf_content))
                
                log_pdf_operation(request, 'docxtopdf', 'success', uploaded_file.name, uploaded_file.size, len(pdf_content), start_time, {'pages': page_count})
                return JsonResponse({
                    'success': True,
                    'download_url': default_storage.url(path),
                    'filename': output_name,
                    'file_size': format_file_size(len(pdf_content)),
                    'pages': page_count,
                    'processing_time': f"{time.time() - start_time:.2f}s"
                })
            else:
                raise Exception("PDF generation failed")

        except Exception as e:
            log_pdf_operation(request, 'docxtopdf', 'failed', request.FILES.get('docx_file').name if request.FILES.get('docx_file') else 'unknown', request.FILES.get('docx_file').size if request.FILES.get('docx_file') else 0, 0, start_time if 'start_time' in locals() else time.time(), {'error': str(e)})
            print(f"Error in docxtopdf_process: {e}")
            return JsonResponse({'error': str(e)}, status=500)
        finally:
            # Cleanup
            if doc:
                try: doc.Close(SaveChanges=False)
                except: pass
            if word:
                try: word.Quit()
                except: pass
            pythoncom.CoUninitialize()
            
            if temp_docx_path and os.path.exists(temp_docx_path):
                try: os.remove(temp_docx_path)
                except: pass
            if temp_pdf_path and os.path.exists(temp_pdf_path):
                try: os.remove(temp_pdf_path)
                except: pass
                
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def keyword_page(request):
    context = {'active_page': 'keyword'}
    return render(request,"keyword-page.html", context)

def extract_keyword_process(request):
    if request.method =="POST":
        try:
            start_time = time.time()
            uploadedfiles = request.FILES.get("pdf_file")
            if not uploadedfiles:
                return JsonResponse({'error':'no file uploaded'}, status=400)
            
            keywords = request.POST.get("keywords", "")
            case_sensitive = request.POST.get("case_sensitive") == 'true'
            whole_words = request.POST.get("whole_words") == 'true'
            include_page_numbers = request.POST.get("include_page_numbers") == 'true'
            match_mode = request.POST.get("match_mode", "any")
            output_mode = request.POST.get("output_format", "single")
            output_name = request.POST.get("output_name", "document.pdf")
            
            found_pages = []
            
            flags = 0 if case_sensitive else re.IGNORECASE
            keyword_list = [k.strip() for k in keywords.split(',') if k.strip()]
            
            if not keyword_list:
                return JsonResponse({'error':'no valid keywords provided'}, status=400)
                
            patterns = []
            for k in keyword_list:
                escaped_k = re.escape(k)
                p = rf"\b{escaped_k}\b" if whole_words else escaped_k
                patterns.append(re.compile(p, flags))
            
            file_bytes = uploadedfiles.read()
            
            with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
                for i, page in enumerate(pdf.pages):
                    text = page.extract_text()
                    if text:
                        if match_mode == "all":
                            if all(p.search(text) for p in patterns):
                                found_pages.append(i)
                        else:
                            if any(p.search(text) for p in patterns):
                                found_pages.append(i)
            
            if not found_pages:
                log_pdf_operation(request, 'extract_keyword', 'failed', uploadedfiles.name, uploadedfiles.size, 0, start_time, {'error': 'no matches found'})
                return JsonResponse({'error':'no matches found'}, status=400)
                
            download_url = ""
            
            with pikepdf.Pdf.open(io.BytesIO(file_bytes)) as src:
                if output_mode == "single":
                    new_pdf = pikepdf.Pdf.new()
                    for p_num in found_pages:
                        new_pdf.pages.append(src.pages[p_num])
                        
                    output_buffer = io.BytesIO()
                    new_pdf.save(output_buffer)
                    output_buffer.seek(0)
                    
                    if not output_name.lower().endswith('.pdf'):
                        output_name += '.pdf'
                        
                    output_size = len(output_buffer.getvalue())
                    path = default_storage.save(output_name, ContentFile(output_buffer.getvalue()))
                    download_url = default_storage.url(path)
                    
                elif output_mode == "multiple":
                    zip_buffer = io.BytesIO()
                    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
                        for p_num in found_pages:
                            new_pdf = pikepdf.Pdf.new()
                            new_pdf.pages.append(src.pages[p_num])
                            
                            pdf_buffer = io.BytesIO()
                            new_pdf.save(pdf_buffer)
                            pdf_buffer.seek(0)
                            
                            suffix = f"_page_{p_num + 1}" if include_page_numbers else f"_{p_num + 1}"
                            base_name = os.path.splitext(output_name)[0]
                            file_name = f"{base_name}{suffix}.pdf"
                            
                            zip_file.writestr(file_name, pdf_buffer.getvalue())
                    
                    zip_buffer.seek(0)
                    base_name = os.path.splitext(output_name)[0]
                    output_name = f"{base_name}.zip"
                    output_size = len(zip_buffer.getvalue())
                    path = default_storage.save(output_name, ContentFile(zip_buffer.getvalue()))
                    download_url = default_storage.url(path)
                    
            log_pdf_operation(request, 'extract_keyword', 'success', uploadedfiles.name, uploadedfiles.size, output_size, start_time, {'pages_found': len(found_pages)})
            return JsonResponse({
                'success': True,
                'download_url': download_url,
                'keywords': keywords,
                'pages_found': len(found_pages),
                'page_numbers': ', '.join(str(p + 1) for p in found_pages),
                'filename': output_name,
                'processing_time': f"{time.time() - start_time:.2f}s"
            })
            
        except Exception as e:
            log_pdf_operation(request, 'extract_keyword', 'failed', request.FILES.get('pdf_file').name if request.FILES.get('pdf_file') else 'unknown', request.FILES.get('pdf_file').size if request.FILES.get('pdf_file') else 0, 0, start_time if 'start_time' in locals() else time.time(), {'error': str(e)})
            print(f"Error in extract_keyword_process: {e}")
            return JsonResponse({'error': str(e)}, status=500)
        
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def signup_page(request):
    return render(request,"signup-page.html")

def signup_process(request):
    if request.method == "POST":
        firstName=request.POST.get("firstName")
        lastName=request.POST.get("lastName")
        email=request.POST.get("email")
        password=request.POST.get("password")

        if users.objects.filter(email=email).exists():
            return JsonResponse({'error': 'An account with this email already exists.'}, status=400)

        is_guest=False
        session_id=secrets.token_urlsafe(32)
        created_at=datetime.now(timezone.utc)
        last_activity=datetime.now(timezone.utc)
        password_hash = make_password(password)
        
        new_user = users(
            first_name=firstName,
            last_name=lastName,
            email=email,
            password_hash=password_hash,
            is_guest=is_guest,
            session_id=session_id,
            created_at=created_at,
            last_activity=last_activity
            , # Added missing comma
            role_as=0 # Default to regular user
        )
        new_user.save()

        # Manually log the user in using Django sessions
        request.session['user_id'] = new_user.id
        request.session['user_first_name'] = new_user.first_name
        return JsonResponse({'success': True, 'message': 'Account created! You are now logged in.'})
        
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def login_process(request):
    if request.method == "POST":
        email = request.POST.get("email")
        password = request.POST.get("password")

        if not email or not password:
            return JsonResponse({'error': 'Email and password are required.'}, status=400)

        try:
            user = users.objects.get(email=email)
        except users.DoesNotExist:
            return JsonResponse({'error': 'Invalid email or password.'}, status=400)

        if check_password(password, user.password_hash):
            # Update last_login timestamp
            user.last_login = datetime.now(timezone.utc)
            user.save()

            request.session['user_id'] = user.id
            request.session['user_first_name'] = user.first_name

            redirect_url = ''
            # Defensively check the role_as attribute
            is_admin = False
            if hasattr(user, 'role_as'):
                role_value = getattr(user, 'role_as')
                # Handle integers, strings, or other types by converting to string and checking
                if str(role_value).strip() == '1':
                    is_admin = True

            if is_admin:
                redirect_url = '/dashboard/'
            else: # Regular user
                redirect_url = '/b/' # Assuming '/b/' is the homepage URL

            return JsonResponse({'success': True, 'message': 'Logged in successfully!', 'redirect_url': redirect_url})
        else:
            return JsonResponse({'error': 'Invalid email or password.'}, status=400)
            
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def logout_user(request):
    request.session.flush() # Clears out all session data securely
    return redirect('index')

def dashboard_page(request):
    user_id = request.session.get('user_id')
    if not user_id:
        return redirect('index') # Redirect to homepage if not logged in

    try:
        user = users.objects.get(id=user_id)
        # Defensively check the role_as attribute
        is_admin = False
        if hasattr(user, 'role_as'):
            role_value = getattr(user, 'role_as')
            if str(role_value).strip() == '1':
                is_admin = True

        if not is_admin: # Check if user is an admin
            return redirect('index') # Redirect to homepage if not admin
    except users.DoesNotExist:
        return redirect('index') # Redirect if user somehow doesn't exist

    return render(request,"admin/dashboard.html")

def dashboard_data(request):
    try:
        today = datetime.now(timezone.utc).date()
        
        user_id = request.session.get('user_id')
        if not user_id:
            return JsonResponse({'success': False, 'error': 'Unauthorized'}, status=401)

        try:
            user = users.objects.get(id=user_id)
            # Defensively check the role_as attribute
            is_admin = False
            if hasattr(user, 'role_as'):
                role_value = getattr(user, 'role_as')
                if str(role_value).strip() == '1':
                    is_admin = True
            
            if not is_admin: # Check if user is an admin
                return JsonResponse({'success': False, 'error': 'Forbidden'}, status=403)
        except users.DoesNotExist:
            return JsonResponse({'success': False, 'error': 'Unauthorized'}, status=401)

        feature_map = {
            'split': 'split',
            'merge': 'merge',
            'imagetopdf': 'imageToPdf',
            'compress': 'compress',
            'lock': 'lock',
            'unlock': 'unlock',
            'docxtopdf': 'docxToPdf',
            'extract_keyword': 'extractByKeyword'
        }
        
        total_files_all_time = pdf_operations.objects.count()
        files_processed_today = pdf_operations.objects.filter(created_at__date=today).count()
        
        users_data = []
        for u in users.objects.all():
            top_feature_obj = pdf_operations.objects.filter(user=u).values('feature_type').annotate(count=Count('feature_type')).order_by('-count').first()
            top_feature_raw = top_feature_obj['feature_type'] if top_feature_obj else 'none'
            top_feature = feature_map.get(top_feature_raw, top_feature_raw)
            
            first_name = u.first_name or ""
            last_name = u.last_name or ""
            
            name = f"{first_name} {last_name}".strip()
            if not name:
                name = f"Guest_{u.session_id[:4]}" if u.session_id else "Unknown"
                
            avatar = "".join([n[0] for n in name.split() if n])[:2].upper()
            if not avatar:
                avatar = "U"
                
            users_data.append({
                'id': u.id,
                'name': name,
                'email': u.email or "guest@session",
                'type': "Guest" if u.is_guest else "Registered",
                'filesProcessed': pdf_operations.objects.filter(user=u).count(),
                'lastActive': u.last_activity.strftime("%Y-%m-%d") if u.last_activity else "-",
                'topFeature': top_feature,
                'avatar': avatar
            })
            
        operations_data = []
        for op in pdf_operations.objects.select_related('user').order_by('-created_at')[:50]:
            user_name = "Unknown"
            user_type = "Unknown"
            if op.user:
                first_name = op.user.first_name or ""
                last_name = op.user.last_name or ""
                user_name = f"{first_name} {last_name}".strip()
                if not user_name:
                    user_name = f"Guest_{op.user.session_id[:4]}" if op.user.session_id else "Unknown"
                user_type = "Guest" if op.user.is_guest else "Registered"
                
            metadata_str = ""
            if op.metadata:
                if isinstance(op.metadata, dict):
                    metadata_str = ", ".join([f"{k}:{v}" for k, v in op.metadata.items()])
                else:
                    metadata_str = str(op.metadata)
                    
            operations_data.append({
                'id': op.id,
                'user_id': op.user.id if op.user else None,
                'userName': user_name,
                'userType': user_type,
                'feature': op.feature_type,
                'status': op.status,
                'inputFile': op.input_filename,
                'sizeKB': round(op.input_size / 1024, 2) if op.input_size else 0,
                'timestamp': op.created_at.strftime("%Y-%m-%d %H:%M:%S") if op.created_at else "-",
                'metadata': metadata_str
            })
            
        feature_usage_today = {
            'split': 0, 'merge': 0, 'imageToPdf': 0, 'compress': 0,
            'lock': 0, 'unlock': 0, 'docxToPdf': 0, 'extractByKeyword': 0
        }
        feature_all_time = feature_usage_today.copy()
        
        for op in pdf_operations.objects.all():
            feat = feature_map.get(op.feature_type, op.feature_type)
            if feat in feature_all_time:
                feature_all_time[feat] += 1
            if op.created_at and op.created_at.date() == today:
                if feat in feature_usage_today:
                    feature_usage_today[feat] += 1
                    
        daily_files_processed = []
        for i in range(6, -1, -1):
            d = today - timedelta(days=i)
            count = pdf_operations.objects.filter(created_at__date=d).count()
            daily_files_processed.append(count)
            
        return JsonResponse({
            'success': True,
            'totalFilesAllTime': total_files_all_time,
            'filesProcessedToday': files_processed_today,
            'usersData': users_data,
            'operationsData': operations_data,
            'featureUsageToday': feature_usage_today,
            'featureAllTime': feature_all_time,
            'dailyFilesProcessed': daily_files_processed,
            'currentUser': {
                'firstName': user.first_name,
                'lastName': user.last_name,
                'email': user.email
            }
        })
    except Exception as e:
        import traceback
        print(traceback.format_exc())
        return JsonResponse({'success': False, 'error': str(e)}, status=500)
    
def edituser_page(request):
    user_id = request.session.get('user_id')
    if not user_id:
        return redirect('index')
    
    try:
        user = users.objects.get(id=user_id)
        context = {
            'active_page': 'edituser',
            'user_first_name': user.first_name,
            'user_last_name': user.last_name,
            'user_email': user.email
        }
        return render(request, "edit-user.html", context)
    except users.DoesNotExist:
        return redirect('index')

def edit_user_process(request):
    if request.method == "POST":
        user_id = request.session.get('user_id')
        if not user_id:
            return JsonResponse({'error': 'Not logged in'}, status=401)
        
        first_name = request.POST.get("firstName")
        last_name = request.POST.get("lastName")
        email = request.POST.get("email")
        current_password = request.POST.get("currentPassword")
        new_password = request.POST.get("newPassword")

        try:
            user = users.objects.get(id=user_id)
        except users.DoesNotExist:
            return JsonResponse({'error': 'User not found'}, status=404)

        if email and email != user.email:
            if users.objects.filter(email=email).exclude(id=user_id).exists():
                return JsonResponse({'error': 'Email already in use'}, status=400)
            user.email = email

        if first_name:
            user.first_name = first_name
            request.session['user_first_name'] = first_name
        if last_name:
            user.last_name = last_name

        if new_password:
            if not current_password or not check_password(current_password, user.password_hash):
                return JsonResponse({'error': 'Incorrect current password'}, status=400)
            user.password_hash = make_password(new_password)

        user.save()
        return JsonResponse({'success': True, 'message': 'Profile updated successfully'})
    
    return JsonResponse({'error': 'Invalid request method'}, status=405)

def filelist_page(request):
    return render(request,"files-list.html")

def user_files_data(request):
    user_id = request.session.get('user_id')
    if not user_id:
        return JsonResponse({'success': False, 'error': 'Not logged in', 'files': []}, status=401)
    
    try:
        ops = pdf_operations.objects.filter(user_id=user_id).order_by('-created_at')
        files_data = []
        
        tool_mapping = {
            'split': {'name': 'Split PDF', 'icon': 'fa-cut'},
            'merge': {'name': 'Merge PDF', 'icon': 'fa-object-group'},
            'imagetopdf': {'name': 'Images to PDF', 'icon': 'fa-file-image'},
            'compress': {'name': 'Compress PDF', 'icon': 'fa-compress-arrows-alt'},
            'lock': {'name': 'Lock PDF', 'icon': 'fa-lock'},
            'unlock': {'name': 'Unlock PDF', 'icon': 'fa-unlock-alt'},
            'docxtopdf': {'name': 'DOCX to PDF', 'icon': 'fa-file-word'},
            'extract_keyword': {'name': 'Extract by Keyword', 'icon': 'fa-search'}
        }
        
        for op in ops:
            feature = op.feature_type
            mapping = tool_mapping.get(feature, {'name': feature.title(), 'icon': 'fa-file-pdf'})
            files_data.append({
                'id': op.id,
                'name': op.input_filename,
                'tool': mapping['name'],
                'toolIcon': mapping['icon'],
                'date': op.created_at.strftime("%Y-%m-%d"),
                'size': op.input_size or 0
            })
            
        return JsonResponse({'success': True, 'files': files_data})
    except Exception as e:
        return JsonResponse({'success': False, 'error': str(e), 'files': []}, status=500)
    
def forgot_password(request):
    return render(request,"otp/forgot-password.html")

def verify_otp(request):
    return render(request,"otp/verify-otp.html")

def change_password(request):
    return render(request,"otp/change-password.html")

def pptxtopdf_page(request):
    context = {'active_page': 'pptxtopdf'}
    return render(request,"pptxtopdf-page.html", context)

def pptxtopdf_process(request):
    if request.method == "POST":
        temp_pptx_path = None
        temp_pdf_path = None
        presentation = None
        powerpoint = None
        
        try:
            start_time = time.time()
            uploaded_file = request.FILES.get("pptx_file")
            if not uploaded_file:
                return JsonResponse({'error': 'No file uploaded'}, status=400)
            
            # Get options
            output_name = request.POST.get('output_name', 'converted.pdf')
            page_size_opt = request.POST.get('page_size', 'Auto')
            orientation_opt = request.POST.get('orientation', 'auto')
            embed_fonts_opt = request.POST.get('embed_fonts', 'yes')
            image_quality_opt = request.POST.get('image_quality', 'medium')

            # Initialize COM for this thread (required for Django dev server)
            pythoncom.CoInitialize()
            
            # Create a temp file for input because PowerPoint needs an absolute path
            fd, temp_pptx_path = tempfile.mkstemp(suffix='.pptx')
            os.close(fd)
            
            with open(temp_pptx_path, 'wb+') as destination:
                for chunk in uploaded_file.chunks():
                    destination.write(chunk)
            
            temp_pdf_path = os.path.splitext(temp_pptx_path)[0] + ".pdf"
            
            powerpoint = win32com.client.Dispatch("PowerPoint.Application")
            try:
                powerpoint.Visible = False
            except:
                # Some environments don't allow hiding the window, proceed anyway
                pass
            
            presentation = powerpoint.Presentations.Open(temp_pptx_path)
            
            # Constants for PowerPoint
            ppSaveAsPDF = 32
            ppPaperA4, ppPaperLetter, ppPaperLegal = 1, 2, 3
            msoOrientationPortrait, msoOrientationLandscape = 1, 2
            ppPrintUseHostSettings = 1
            ppPrintHandoutVerticalScale = 0
            ppPrintFrameSlides = 1
            
            # Apply page size if not Auto
            if page_size_opt != 'Auto':
                size_map = {'A4': ppPaperA4, 'Letter': ppPaperLetter, 'Legal': ppPaperLegal}
                if page_size_opt in size_map:
                    presentation.PageSetup.PaperSize = size_map[page_size_opt]
            
            # Apply orientation if not auto
            if orientation_opt != 'auto':
                presentation.PageSetup.Orientation = msoOrientationLandscape if orientation_opt == 'landscape' else msoOrientationPortrait
            
            # Export to PDF
            presentation.ExportAsFixedFormat(
                Path=temp_pdf_path,
                FixedFormatType=ppSaveAsPDF,
                Intent=ppPrintUseHostSettings,
                FrameSlides=ppPrintFrameSlides,
                HandoutOrder=ppPrintHandoutVerticalScale
            )
            
            presentation.Close()
            presentation = None
            
            # Read generated PDF
            if os.path.exists(temp_pdf_path):
                with open(temp_pdf_path, 'rb') as f:
                    pdf_content = f.read()
                
                # Get page count using pikepdf
                try:
                    pdf_reader = pikepdf.Pdf.open(io.BytesIO(pdf_content))
                    page_count = len(pdf_reader.pages)
                except:
                    page_count = '?'
                
                if not output_name.endswith('.pdf'):
                    output_name += '.pdf'
                
                path = default_storage.save(output_name, ContentFile(pdf_content))
                
                log_pdf_operation(request, 'pptxtopdf', 'success', uploaded_file.name, uploaded_file.size, len(pdf_content), start_time, {'pages': page_count})
                return JsonResponse({
                    'success': True,
                    'download_url': default_storage.url(path),
                    'filename': output_name,
                    'file_size': format_file_size(len(pdf_content)),
                    'pages': page_count,
                    'processing_time': f"{time.time() - start_time:.2f}s"
                })
            else:
                raise Exception("PDF generation failed")

        except Exception as e:
            log_pdf_operation(request, 'pptxtopdf', 'failed', request.FILES.get('pptx_file').name if request.FILES.get('pptx_file') else 'unknown', request.FILES.get('pptx_file').size if request.FILES.get('pptx_file') else 0, 0, start_time if 'start_time' in locals() else time.time(), {'error': str(e)})
            print(f"Error in pptxtopdf_process: {e}")
            return JsonResponse({'error': str(e)}, status=500)
        finally:
            # Cleanup
            if presentation:
                try: presentation.Close()
                except: pass
            if powerpoint:
                try: powerpoint.Quit()
                except: pass
            pythoncom.CoUninitialize()
            
            if temp_pptx_path and os.path.exists(temp_pptx_path):
                try: os.remove(temp_pptx_path)
                except: pass
            if temp_pdf_path and os.path.exists(temp_pdf_path):
                try: os.remove(temp_pdf_path)
                except: pass
                
    return JsonResponse({'error': 'Invalid request method'}, status=405)
