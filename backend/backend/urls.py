"""URL configuration for the Luminary backend."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_yasg import openapi
from drf_yasg.views import get_schema_view
from rest_framework import permissions

schema_view = get_schema_view(
    openapi.Info(
        title="Luminary Backend APIs",
        default_version="v1",
        description="API documentation for the Luminary blog platform.",
    ),
    public=True,
    permission_classes=(permissions.AllowAny,),
)


def api_root(request):
    return JsonResponse({"name": "Luminary API", "version": "v1"})


urlpatterns = [
    # Interactive API docs are only exposed while developing.
    path(
        "",
        schema_view.with_ui("swagger", cache_timeout=0) if settings.DEBUG else api_root,
        name="schema-swagger-ui",
    ),
    path("admin/", admin.site.urls),
    path("api/v1/", include("api.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
