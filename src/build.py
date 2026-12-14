"""Rebuild index.html: inlines the command parser (core.js) into the page template."""
import pathlib
here = pathlib.Path(__file__).parent
page = (here / 'template.html').read_text().replace('/*CORE*/', (here / 'core.js').read_text())
(here.parent / 'index.html').write_text(page)
print('index.html rebuilt')
