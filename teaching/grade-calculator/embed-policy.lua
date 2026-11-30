function RawBlock(block)
  if block.format ~= "html" then return end
  local path = block.text:match('data%-policy="([^"]+)"')
  if not path then return end

  local file = assert(io.open(pandoc.path.join({pandoc.path.directory(quarto.doc.input_file), path}), "r"))
  local policy = file:read("*a")
  file:close()
  local escaped = policy:gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;")
  block.text = block.text:gsub(' data%-policy="[^"]+"', "", 1):gsub("</div>", function()
    return '<span hidden class="grade-policy">' .. escaped .. '</span></div>'
  end, 1)
  return block
end
