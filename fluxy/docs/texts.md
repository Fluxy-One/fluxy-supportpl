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

Removed from the stock texts: the link to a client portal with "request a new password" (there is no portal and no password
sign-in) and the line advertising the helpdesk software.

Open: the promised date of the answer needs a service level, which is not decided yet.
