# Texts clients read

Source language is English. The texts live in the application's configuration (admin: triggers, signatures, settings);
this file is their record. Change both together.

What clients asked for (emulated interviews, four personas): the case number and the date of the answer in the first lines,
a named person, the regulation the answer rests on, their own language, no marketing and no selling in a support email.

| Where | Setting | Text |
| --- | --- | --- |
| Case number in subjects and texts | `ticket_hook` | `Case#` |
| Reply when a new case arrives by email (trigger 1, active) | subject | `We have received your message: #{ticket.title}` |
| | body | Hello #{ticket.customer.firstname}, / We have received your message and opened case **#{config.ticket_hook}#{ticket.number}**. / Your question: #{ticket.title} / To add anything, reply to this email and keep the case number in the subject. / Fluxy Support / SIA Fluxy One · Fluxy. Let it Flow! |
| Reply to a follow-up (trigger 2, inactive) | subject | `We have added your message: #{ticket.title}` |
| | body | Hello #{ticket.customer.firstname}, / We have added your message to case **#{config.ticket_hook}#{ticket.number}**. / Fluxy Support / SIA Fluxy One · Fluxy. Let it Flow! |
| Signature of every reply | signature `default` | #{user.firstname} #{user.lastname} / Fluxy Support / SIA Fluxy One · Fluxy. Let it Flow! |

## Look

The emails follow the Fluxy design system as far as an email can: warm paper ground, a white card with a hairline,
a teal header with the text wordmark (lime "fl" on teal, the one place lime appears), teal ink, muted footer with the company and the slogan.
No web fonts in email: the font setting `html_email_css_font` names Lato first and falls back to the system face.
The application's sanitiser keeps only some CSS: colours, padding, borders and font size on table cells; no font weight
(bold is `<b>`), no styles on paragraphs. The layout is therefore built from table rows. The HTML as set:
`texts/new-case.html`, `texts/follow-up.html`, `texts/signature.html`.

Removed from the stock texts: the link to a client portal with "request a new password" (there is no portal and no password
sign-in) and the line advertising the helpdesk software.

Open: the promised date of the answer needs a service level, which is not decided yet.
