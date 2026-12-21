# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# The waiting-time dial is painted on a canvas in a colour per state, from Zammad's green-to-orange
# scale. After it is painted, its shape is repainted in the platform green; the transparency stays.
widget = App.Config.get('ticket_waiting_time', 'Stats')
if widget?.controller
  original = widget.controller::renderWidgetClockFace
  widget.controller::renderWidgetClockFace = (args...) ->
    original.apply(@, args)
    canvas = @el.find('canvas').get(0)
    return if !canvas
    ctx = canvas.getContext('2d')
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.globalAlpha = 1
    ctx.fillStyle = '#16a34a'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
