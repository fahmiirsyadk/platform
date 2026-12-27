const all = Array.from(C.scene.collection.children)
for (const c of all) {
  for (const other of all) other.hide_render = other.name !== c.name
  await ba.render.sequence({ out_dir: `${params.out}/${c.name}`, frame_start: 1, frame_end: 16, samples: 24, chunk_size: 16 })
}
return all.map((c) => c.name)
