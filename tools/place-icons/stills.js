const all = Array.from(C.scene.collection.children)
for (const c of all) {
  for (const other of all) other.hide_render = other.name !== c.name
  await ba.render.sequence({ out_dir: `${params.out}/${c.name}`, frame_start: 1, frame_end: 1, samples: 32, chunk_size: 1 })
}
return all.length
