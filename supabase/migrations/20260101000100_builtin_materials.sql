insert into public.materials (material_id, owner_id, name, category, params_json, is_builtin) values
  ('mat-brick', null, 'Brick', 'brick', '{"color":"#a0522d","roughness":0.9,"metalness":0,"normalStrength":1,"tiling":1,"opacity":1}', true),
  ('mat-timber', null, 'Timber', 'timber', '{"color":"#8b6b4a","roughness":0.7,"metalness":0,"normalStrength":1,"tiling":1,"opacity":1}', true),
  ('mat-glass', null, 'Glass', 'glass', '{"color":"#bfe3f0","roughness":0.05,"metalness":0,"normalStrength":0,"tiling":1,"opacity":0.4}', true),
  ('mat-concrete', null, 'Concrete', 'concrete', '{"color":"#9a9a9a","roughness":0.9,"metalness":0,"normalStrength":1,"tiling":1,"opacity":1}', true),
  ('mat-stone', null, 'Stone', 'stone', '{"color":"#8a8680","roughness":0.85,"metalness":0,"normalStrength":1,"tiling":1,"opacity":1}', true),
  ('mat-plaster', null, 'Plaster', 'plaster', '{"color":"#e8e4dc","roughness":0.95,"metalness":0,"normalStrength":1,"tiling":1,"opacity":1}', true),
  ('mat-metal', null, 'Metal', 'metal', '{"color":"#b8bcc2","roughness":0.35,"metalness":1,"normalStrength":1,"tiling":1,"opacity":1}', true)
on conflict (material_id) do nothing;
