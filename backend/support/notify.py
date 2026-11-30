"""In-app notifications for support tickets, in the person's own language.

The person who opened a ticket hears about every answer from the SOBO team
and, above all, when their request is resolved: the notification carries the
team's full answer so it can be read without opening anything else. Super
admins hear about every new ticket.
"""
from accounts.notify import notify, super_admins

# [English, Gujarati, Hindi]; the app defaults to Gujarati.
MESSAGES = {
    "resolved_title": [
        "Your support request has been resolved",
        "તમારી સપોર્ટ વિનંતી ઉકેલાઈ ગઈ છે",
        "आपका सपोर्ट अनुरोध हल हो गया है",
    ],
    "resolved_body": [
        "Request {code}: {subject}\nHere is our response: {answer}",
        "વિનંતી {code}: {subject}\nઅમારો જવાબ: {answer}",
        "अनुरोध {code}: {subject}\nहमारा जवाब: {answer}",
    ],
    "resolved_body_plain": [
        "Request {code}: {subject}\nThe SOBO team marked it as resolved. Open it to see the full history.",
        "વિનંતી {code}: {subject}\nSOBO ટીમે તેને ઉકેલાયેલ તરીકે ચિહ્નિત કરી છે. આખો ઇતિહાસ જોવા ખોલો.",
        "अनुरोध {code}: {subject}\nSOBO टीम ने इसे हल के रूप में चिह्नित किया है। पूरा इतिहास देखने के लिए खोलें।",
    ],
    "reply_title": [
        "New reply on your request {code}",
        "તમારી વિનંતી {code} પર નવો જવાબ",
        "आपके अनुरोध {code} पर नया जवाब",
    ],
    "progress_title": [
        "Your request {code} is now in progress",
        "તમારી વિનંતી {code} પર કામ ચાલુ છે",
        "आपके अनुरोध {code} पर काम जारी है",
    ],
    "progress_body": [
        "The SOBO team is working on: {subject}",
        "SOBO ટીમ આના પર કામ કરી રહી છે: {subject}",
        "SOBO टीम इस पर काम कर रही है: {subject}",
    ],
}
LANG_INDEX = {"en": 0, "gu": 1, "hi": 2}


def _lang(user):
    from accounts.models import Profile

    profile = Profile.objects.filter(id=user).only("language").first()
    return getattr(profile, "language", "") or "gu"


def _say(key, lang, **values):
    text = MESSAGES[key][LANG_INDEX.get(lang, 1)]
    return text.format(**values)


def ticket_link(user, ticket):
    """Where the person reads this ticket: their own dashboard's help section."""
    from accounts.sessions import OWNER_HOME, SUPER_ADMIN_HOME, home_for

    home = home_for(user)
    section = {OWNER_HOME: "help", SUPER_ADMIN_HOME: "support"}.get(home, "support")
    return f"{home}/{section}?ticket={ticket.id}"


def latest_team_answer(ticket):
    event = ticket.events.filter(staff=True, kind="message").exclude(body="").order_by("-created_at").first()
    return event.body if event else ""


def notify_ticket_update(ticket, event_id, *, resolved=False, reply="", in_progress=False):
    """Tell the ticket owner what the team did. One notification per event."""
    user = ticket.user
    lang = _lang(user)
    link = ticket_link(user, ticket)
    values = {"code": ticket.code, "subject": ticket.subject}
    if resolved:
        answer = reply or latest_team_answer(ticket)
        body = _say("resolved_body", lang, answer=answer, **values) if answer else _say("resolved_body_plain", lang, **values)
        return notify([user], "ticket_resolved", f"ticket-resolved:{ticket.id}:{event_id}", _say("resolved_title", lang, **values), body, link)
    if reply:
        return notify([user], "ticket_reply", f"ticket-reply:{ticket.id}:{event_id}", _say("reply_title", lang, **values), reply, link)
    if in_progress:
        return notify([user], "ticket_progress", f"ticket-progress:{ticket.id}:{event_id}", _say("progress_title", lang, **values),
                      _say("progress_body", lang, **values), link)
    return 0


def notify_admins_new_ticket(ticket):
    who = ticket.user.get_full_name().strip() or ticket.user.email or ticket.user.username
    return notify(super_admins(), "ticket_created", f"ticket-created:{ticket.id}",
                  f"New support ticket {ticket.code}: {ticket.subject}"[:200],
                  f"{who} ({ticket.get_category_display()}): {ticket.description[:280]}",
                  f"/sobo/admin/support?ticket={ticket.id}")
