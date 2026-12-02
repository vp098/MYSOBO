import logging

from django.conf import settings
from django.db import DatabaseError, connection, transaction
from django.http import JsonResponse

logger = logging.getLogger("mysobo.api")


class PostgreSQLRLSContextMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if connection.vendor != "postgresql":
            return self.get_response(request)

        try:
            user_id = self._get_authenticated_user_id(request)
            with transaction.atomic():
                with connection.cursor() as cursor:
                    # All settings are transaction-local, so they never leak
                    # to another request through the connection pooler.
                    # JIT is off: API queries touch few rows, but the smart
                    # search builds one large query (dozens of EXISTS
                    # subqueries) whose cost estimate can cross the JIT
                    # thresholds; compiling it with LLVM then takes longer
                    # than running it and can hit the statement timeout.
                    cursor.execute(
                        "SELECT set_config('mysobo.user_id', %s, true), "
                        "set_config('statement_timeout', %s, true), "
                        "set_config('lock_timeout', %s, true), "
                        "set_config('jit', 'off', true)",
                        [
                            str(user_id) if user_id else "",
                            str(getattr(settings, "DB_STATEMENT_TIMEOUT_MS", 5000)),
                            str(getattr(settings, "DB_LOCK_TIMEOUT_MS", 3000)),
                        ],
                    )
                return self.get_response(request)
        except DatabaseError as error:
            # The database cannot be reached (for example the pooler is full):
            # answer JSON the app understands instead of an HTML 500 page.
            logger.error("Database unavailable for %s %s: %s", request.method, request.path, error)
            return JsonResponse(
                {"detail": "MySobo is busy right now. Please try again in a moment.", "code": "database_unavailable", "error": type(error).__name__},
                status=503,
            )

    @staticmethod
    def _get_authenticated_user_id(request):
        session_user = getattr(request, "user", None)
        if session_user and session_user.is_authenticated:
            return session_user.pk

        authorization = request.headers.get("Authorization", "")
        scheme, separator, token_key = authorization.partition(" ")
        if not separator or scheme.lower() != "token" or not token_key:
            return None

        from rest_framework.authtoken.models import Token

        return Token.objects.filter(key=token_key.strip()).values_list("user_id", flat=True).first()
