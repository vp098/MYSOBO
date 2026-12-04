from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from directory.photo_views import OwnerPhotoDetailView, OwnerPhotoOrderView, OwnerPhotoRoleView, OwnerPhotosView
from django.urls import include, path
from mysobo.media_views import media_file
from directory.workflow_views import AdminInboxView, OwnerDraftView, OwnerSuggestionsView
from directory.category_views import AdminOwnerCategoriesView, OwnerCategoryCreateView
from accounts.password_reset import PasswordResetConfirmView, PasswordResetRequestView
from accounts.notification_views import NotificationsReadView, NotificationsView
from accounts.realtime import RealtimeTokenView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.authtoken.views import obtain_auth_token
from accounts.views import AuthConfigView, DemoEmailLoginView, EmailLoginView, EmailRegisterView, GoogleLoginView, OTPRequestView, OTPVerifyView
from support.views import AdminTicketActionView, AdminTicketsView, TicketAttachmentView, TicketDetailView, TicketReplyView, TicketsView
from directory.views import SearchSuggestView
from directory.manage_views import (
    AdminCatalogItemView, AdminCatalogView, AdminInviteDetailView, AdminInvitesView, AdminUserUpdateView, OwnerCatalogItemView,
    OwnerCatalogPhotoView, OwnerCatalogPhotosView, OwnerCatalogView,
)
from directory.enquiry_views import (
    OwnerEnquiriesView, OwnerEnquiryView, OwnerInsightsView, OwnerUsageView, SendEnquiryView,
)
from directory.verification_views import (
    AdminBadgeQueueView, AdminBadgeView, AdminDocumentReviewView, DocumentFileView, OwnerBadgeRequestView, OwnerDocumentView,
    OwnerDocumentsView,
)
from directory.insights import AdminOverviewView, AdminUsersView, MyActivityView, MyProfileView, OffersFeedView
from billing.views import AdminInvoicePayView, AdminInvoicesView, BillingCronView, InvoiceEmailView, InvoicePdfView, OwnerInvoicesView
from billing.payment_views import (
    AdminOnlinePaymentsView, InvoiceCheckoutView, OwnerPaymentsView, RazorpayFailedView, RazorpayVerifyView, RazorpayWebhookView,
)
from directory.portal_views import (
    AdminAuditView,
    AdminBusinessesView,
    AdminPostsView,
    AdminReportsView,
    AdminSettingsView,
    OwnerReviewReplyView,
    OwnerReviewsView,
    OwnerStatsView,
    HealthView,
    OwnerHoursView,
    PreferencesView,
    AdminBusinessImportView,
    AdminBusinessVerifyView,
    AdminClaimsView,
    AdminDashboardView,
    AdminPaymentsView,
    AdminPlanRequestsView,
    AdminPlansView,
    CsrfView,
    CurrentUserView,
    LogoutView,
    OwnerBusinessesView,
    OwnerRequestApprovalView,
    SavedBusinessesView,
    OwnerClaimableBusinessesView,
    OwnerClaimsView,
    OwnerPlansView,
    PublicPlansView,
    OwnerPostsView,
    OwnerPostDetailView,
    AvatarView,
)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", HealthView.as_view(), name="health"),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema")),
    path("api/auth/login/", obtain_auth_token, name="auth-login"),
    path("api/auth/otp/request/", OTPRequestView.as_view(), name="auth-otp-request"),
    path("api/auth/otp/verify/", OTPVerifyView.as_view(), name="auth-otp-verify"),
    path("api/auth/google/", GoogleLoginView.as_view(), name="auth-google"),
    path("api/auth/demo-email/", DemoEmailLoginView.as_view(), name="auth-demo-email"),
    path("api/auth/email/register/", EmailRegisterView.as_view(), name="auth-email-register"),
    path("api/auth/email/login/", EmailLoginView.as_view(), name="auth-email-login"),
    path("api/auth/me/", CurrentUserView.as_view(), name="auth-me"),
    path("api/auth/csrf/", CsrfView.as_view(), name="auth-csrf"),
    path("api/auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("api/owner/businesses/", OwnerBusinessesView.as_view(), name="owner-businesses"),
    path("api/owner/businesses/<uuid:business_id>/request-approval/", OwnerRequestApprovalView.as_view(), name="owner-request-approval"),
    path("api/me/saved/", SavedBusinessesView.as_view(), name="me-saved"),
    path("api/owner/claimable/", OwnerClaimableBusinessesView.as_view(), name="owner-claimable"),
    path("api/owner/claims/", OwnerClaimsView.as_view(), name="owner-claims"),
    path("api/owner/posts/", OwnerPostsView.as_view(), name="owner-posts"),
    path("api/owner/posts/<uuid:post_id>/", OwnerPostDetailView.as_view(), name="owner-post-detail"),
    path("api/me/avatar/", AvatarView.as_view(), name="me-avatar"),
    path("api/plans/", PublicPlansView.as_view(), name="public-plans"),
    path("api/auth/config/", AuthConfigView.as_view(), name="auth-config"),
    path("api/auth/password/reset/", PasswordResetRequestView.as_view(), name="auth-password-reset"),
    path("api/auth/password/reset/confirm/", PasswordResetConfirmView.as_view(), name="auth-password-reset-confirm"),
    path("api/search/suggest/", SearchSuggestView.as_view(), name="search-suggest"),
    path("api/offers/", OffersFeedView.as_view(), name="offers-feed"),
    path("api/me/activity/", MyActivityView.as_view(), name="me-activity"),
    path("api/me/profile/", MyProfileView.as_view(), name="me-profile"),
    path("api/admin/overview/", AdminOverviewView.as_view(), name="admin-overview"),
    path("api/admin/users/", AdminUsersView.as_view(), name="admin-users"),
    path("api/admin/users/<uuid:user_id>/", AdminUserUpdateView.as_view(), name="admin-user-update"),
    path("api/admin/invites/", AdminInvitesView.as_view(), name="admin-invites"),
    path("api/admin/invites/<uuid:invite_id>/", AdminInviteDetailView.as_view(), name="admin-invite"),
    path("api/admin/catalog/", AdminCatalogView.as_view(), name="admin-catalog"),
    path("api/admin/catalog/<str:kind>/<uuid:item_id>/", AdminCatalogItemView.as_view(), name="admin-catalog-item"),
    path("api/owner/catalog/", OwnerCatalogView.as_view(), name="owner-catalog"),
    path("api/owner/catalog/<str:kind>/<uuid:item_id>/", OwnerCatalogItemView.as_view(), name="owner-catalog-item"),
    path("api/owner/catalog/<str:kind>/<uuid:item_id>/photos/", OwnerCatalogPhotosView.as_view(), name="owner-catalog-photos"),
    path("api/owner/catalog/<str:kind>/<uuid:item_id>/photos/<uuid:photo_id>/", OwnerCatalogPhotoView.as_view(), name="owner-catalog-photo"),
    path("api/owner/usage/", OwnerUsageView.as_view(), name="owner-usage"),
    path("api/owner/insights/", OwnerInsightsView.as_view(), name="owner-insights"),
    path("api/owner/enquiries/", OwnerEnquiriesView.as_view(), name="owner-enquiries"),
    path("api/owner/enquiries/<uuid:enquiry_id>/", OwnerEnquiryView.as_view(), name="owner-enquiry"),
    path("api/businesses/<uuid:business_id>/enquiries/", SendEnquiryView.as_view(), name="business-enquiry"),
    path("api/owner/documents/", OwnerDocumentsView.as_view(), name="owner-documents"),
    path("api/owner/documents/<uuid:document_id>/", OwnerDocumentView.as_view(), name="owner-document"),
    path("api/owner/badge/", OwnerBadgeRequestView.as_view(), name="owner-badge"),
    path("api/documents/<uuid:document_id>/file/", DocumentFileView.as_view(), name="document-file"),
    path("api/admin/badges/", AdminBadgeQueueView.as_view(), name="admin-badges"),
    path("api/admin/badges/<uuid:business_id>/", AdminBadgeView.as_view(), name="admin-badge"),
    path("api/admin/documents/<uuid:document_id>/", AdminDocumentReviewView.as_view(), name="admin-document"),
    path("api/support/tickets/", TicketsView.as_view(), name="support-tickets"),
    path("api/support/tickets/<uuid:ticket_id>/", TicketDetailView.as_view(), name="support-ticket"),
    path("api/support/tickets/<uuid:ticket_id>/reply/", TicketReplyView.as_view(), name="support-ticket-reply"),
    path("api/support/tickets/<uuid:ticket_id>/attachment/", TicketAttachmentView.as_view(), name="support-ticket-attachment"),
    path("api/admin/tickets/", AdminTicketsView.as_view(), name="admin-tickets"),
    path("api/admin/tickets/<uuid:ticket_id>/", AdminTicketActionView.as_view(), name="admin-ticket-action"),
    path("api/invoices/<uuid:invoice_id>/pdf/", InvoicePdfView.as_view(), name="invoice-pdf"),
    path("api/invoices/<uuid:invoice_id>/email/", InvoiceEmailView.as_view(), name="invoice-email"),
    path("api/admin/invoices/", AdminInvoicesView.as_view(), name="admin-invoices"),
    path("api/admin/invoices/<uuid:invoice_id>/pay/", AdminInvoicePayView.as_view(), name="admin-invoice-pay"),
    path("api/cron/billing/", BillingCronView.as_view(), name="cron-billing"),
    path("api/invoices/<uuid:invoice_id>/checkout/", InvoiceCheckoutView.as_view(), name="invoice-checkout"),
    path("api/payments/razorpay/verify/", RazorpayVerifyView.as_view(), name="razorpay-verify"),
    path("api/payments/razorpay/failed/", RazorpayFailedView.as_view(), name="razorpay-failed"),
    path("api/payments/razorpay/webhook/", RazorpayWebhookView.as_view(), name="razorpay-webhook"),
    path("api/owner/payments/", OwnerPaymentsView.as_view(), name="owner-payments"),
    path("api/admin/online-payments/", AdminOnlinePaymentsView.as_view(), name="admin-online-payments"),
    path("api/owner/plans/", OwnerPlansView.as_view(), name="owner-plans"),
    path("api/admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("api/admin/claims/", AdminClaimsView.as_view(), name="admin-claims"),
    path("api/admin/businesses/", AdminBusinessesView.as_view(), name="admin-businesses"),
    path("api/admin/businesses/import/", AdminBusinessImportView.as_view(), name="admin-business-import"),
    path("api/admin/businesses/<uuid:business_id>/verify/", AdminBusinessVerifyView.as_view(), name="admin-business-verify"),
    path("api/admin/plan-requests/", AdminPlanRequestsView.as_view(), name="admin-plan-requests"),
    path("api/admin/plans/", AdminPlansView.as_view(), name="admin-plans"),
    path("api/admin/payments/", AdminPaymentsView.as_view(), name="admin-payments"),
    path("api/admin/posts/", AdminPostsView.as_view(), name="admin-posts"),
    path("api/admin/reports/", AdminReportsView.as_view(), name="admin-reports"),
    path("api/admin/audit/", AdminAuditView.as_view(), name="admin-audit"),
    path("api/admin/settings/", AdminSettingsView.as_view(), name="admin-settings"),
    path("api/owner/stats/", OwnerStatsView.as_view(), name="owner-stats"),
    path("api/owner/reviews/", OwnerReviewsView.as_view(), name="owner-reviews"),
    path("api/owner/reviews/<uuid:review_id>/reply/", OwnerReviewReplyView.as_view(), name="owner-review-reply"),
    path("api/owner/businesses/<uuid:business_id>/hours/", OwnerHoursView.as_view(), name="owner-hours"),
    path("api/owner/businesses/<uuid:business_id>/photos/", OwnerPhotosView.as_view(), name="owner-photos"),
    path("api/owner/businesses/<uuid:business_id>/photos/order/", OwnerPhotoOrderView.as_view(), name="owner-photo-order"),
    path("api/owner/businesses/<uuid:business_id>/photos/<uuid:photo_id>/", OwnerPhotoDetailView.as_view(), name="owner-photo"),
    path("api/owner/businesses/<uuid:business_id>/photos/<uuid:photo_id>/role/", OwnerPhotoRoleView.as_view(), name="owner-photo-role"),
    path("api/owner/invoices/", OwnerInvoicesView.as_view(), name="owner-invoices"),
    path("api/me/preferences/", PreferencesView.as_view(), name="me-preferences"),
    path("api/media/<path:name>", media_file, name="media-file"),
    path("api/admin/inbox/", AdminInboxView.as_view(), name="admin-inbox"),
    path("api/owner/draft/", OwnerDraftView.as_view(), name="owner-draft"),
    path("api/owner/suggestions/", OwnerSuggestionsView.as_view(), name="owner-suggestions"),
    path("api/owner/categories/", OwnerCategoryCreateView.as_view(), name="owner-category-create"),
    path("api/admin/owner-categories/", AdminOwnerCategoriesView.as_view(), name="admin-owner-categories"),
    path("api/me/notifications/", NotificationsView.as_view(), name="me-notifications"),
    path("api/me/notifications/read/", NotificationsReadView.as_view(), name="me-notifications-read"),
    path("api/me/notifications/realtime-token/", RealtimeTokenView.as_view(), name="notifications-realtime-token"),
    path("api/", include("directory.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
