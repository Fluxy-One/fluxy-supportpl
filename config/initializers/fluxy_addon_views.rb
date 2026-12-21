# Copyright (C) 2026 SIA Fluxy One
# SPDX-License-Identifier: AGPL-3.0-only

# Templates in fluxy/addons/views take the place of the Zammad templates at the same path,
# so a Fluxy screen changes without editing a Zammad file. See MODIFICATIONS.md.
ActiveSupport.on_load(:action_controller_base) do
  prepend_view_path Rails.root.join('fluxy/addons/views')
end
