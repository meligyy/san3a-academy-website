# Maker Journals importer, step 1: index.json (an export of the "Projects" sheet of "Maker Diploma – Final
# Project Index", one object per row: round, name, project, theme, type, tech, status, page, site) -> keys.json,
# the published rows keyed by their page path.
import json, os, re
SP = os.path.abspath(os.environ.get('JOURNALS_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.journals-work')))
rows = [x for x in json.load(open(SP + '/index.json')) if x['status'] == 'Published']
def key(x):
    return re.sub(r'[^a-z0-9-]+', '-', x['page'].strip('/').replace('san3atech.com/', '').replace('view/', 'v-').replace('/', '--').lower()).strip('-')
json.dump({key(x): x for x in rows}, open(SP + '/keys.json', 'w'), ensure_ascii=False, indent=1)
print(len(rows), 'published journals')
