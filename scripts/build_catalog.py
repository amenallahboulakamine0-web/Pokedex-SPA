#!/usr/bin/env python3
"""Build the trainer's local game data from two checked-out PokéAPI sources.

Usage: python scripts/build_catalog.py /path/to/data/v2/csv /path/to/sprites/pokemon
Requires Python 3 and Pillow with WebP support, only when rebuilding.
Source CSVs: https://github.com/PokeAPI/pokeapi/tree/5787c890a4d0650e4c624bf1d17e5e7286b4500c/data/v2/csv
Pixel art: https://github.com/PokeAPI/sprites/tree/973dceb6126d0baa641c5ffd54d2537db938d95c/sprites/pokemon
Pokémon characters and artwork belong to their respective owners; see the sprites repository for credits.
"""

import argparse
import base64
import csv
import io
import json
from collections import defaultdict
from pathlib import Path

from PIL import Image


OUT = Path(__file__).resolve().parents[1] / 'js' / 'catalog'
FR, EN = '5', '9'
STRUGGLE = 165
# These effect IDs deal ordinary single-turn damage. Secondary effects, items,
# weather and critical hits are outside the rules of the trainer's arena.
BASIC_DAMAGE = {1, 3, 5, 6, 7, 18, 32, 35, 37, 44, 69, 70, 71, 72, 73,
                74, 77, 79, 104, 126, 139, 140, 141, 147, 148, 187, 201,
                272, 296, 297, 331}
# Prefer the same main-series ruleset for the original national dex. Newer
# evolutions use a single later title in which their default form appears.
VERSION_ORDER = (18, 25, 27, 26, 20, 22, 21, 23, 24, 16, 15, 14, 11, 10, 9)


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def map_labels(rows, key, language=FR, field='name'):
    return {int(row[key]): row[field] for row in rows if row['local_language_id'] == language}


def load_sets(rows, ids, allowed):
    """Keep level-up moves through level 50, and machines, in their original game."""
    learnsets = defaultdict(lambda: defaultdict(dict))
    for row in rows:
        pid, version, move = int(row['pokemon_id']), int(row['version_group_id']), int(row['move_id'])
        if pid not in ids or move not in allowed or version not in VERSION_ORDER:
            continue
        method = row['pokemon_move_method_id']
        if method == '1' and int(row['level']) <= 50:
            learnsets[pid][version][move] = True
        elif method == '4':
            learnsets[pid][version].setdefault(move, False)
    return learnsets


def choose_moves(species_types, stats, learned, moves, chart):
    """Give each species its own attacks, then diversify types and useful targets."""
    if not learned:
        return [STRUGGLE]
    attack, special = stats[1], stats[3]
    selected, covered = [], set()
    while len(selected) < min(4, len(learned)):
        def score(mid):
            row = moves[mid]
            kind = row['type']
            stat = attack if row['category'] == 'physical' else special
            same_type = kind in species_types
            used_types = {moves[m]['type'] for m in selected}
            new_targets = {t for t, factor in chart[kind].items() if factor > 1} - covered
            force_stab = same_type and kind not in used_types
            power = row['power'] * (0.65 + 0.35 * stat / max(attack, special))
            # Native attacks retain the species' identity. A strong teachable
            # move can fill a hole when the level-up repertoire is narrow.
            score_value = power + (32 if learned[mid] else 0) + min(3, len(new_targets)) * 9
            return (force_stab, kind not in used_types, score_value, -mid)

        best = max((mid for mid in learned if mid not in selected), key=score)
        selected.append(best)
        covered.update(t for t, factor in chart[moves[best]['type']].items() if factor > 1)
    return selected


def compact_sprite(path):
    with Image.open(path) as image:
        rgba = image.convert('RGBA')
        if rgba.size != (96, 96) or not rgba.getbbox():
            raise ValueError(f'Unsupported sprite at {path}')
        buf = io.BytesIO()
        rgba.save(buf, format='WEBP', lossless=True, method=6)
        return base64.b64encode(buf.getvalue()).decode('ascii')


def build(csv_dir, sprite_dir):
    def rows(name):
        with (csv_dir / f'{name}.csv').open(encoding='utf-8', newline='') as stream:
            yield from csv.DictReader(stream)

    OUT.mkdir(exist_ok=True, parents=True)
    species = list(rows('pokemon_species'))
    chains = {row['evolution_chain_id'] for row in species if int(row['id']) <= 493}
    dex = {int(row['id']): row for row in species if row['evolution_chain_id'] in chains}
    forms = {int(row['species_id']): row for row in rows('pokemon') if row['is_default'] == '1'}
    types = {int(row['id']): row['identifier'] for row in rows('types') if 1 <= int(row['id']) <= 18}
    type_names = map_labels(rows('type_names'), 'type_id')
    pokemon_fr = map_labels(rows('pokemon_species_names'), 'pokemon_species_id')
    pokemon_en = map_labels(rows('pokemon_species_names'), 'pokemon_species_id', EN)
    move_names = map_labels(rows('move_names'), 'move_id')
    stats_by_id = defaultdict(dict)
    for row in rows('pokemon_stats'):
        stats_by_id[int(row['pokemon_id'])][int(row['stat_id'])] = int(row['base_stat'])
    types_by_id = defaultdict(dict)
    for row in rows('pokemon_types'):
        types_by_id[int(row['pokemon_id'])][int(row['slot'])] = types[int(row['type_id'])]
    default_ids = {int(forms[sid]['id']) for sid in dex}
    ability_names = map_labels(rows('ability_names'), 'ability_id')
    abilities = defaultdict(dict)
    for row in rows('pokemon_abilities'):
        if int(row['pokemon_id']) not in default_ids:
            continue
        abilities[int(row['pokemon_id'])][int(row['slot'])] = ability_names[int(row['ability_id'])]

    chart = defaultdict(dict)
    for row in rows('type_efficacy'):
        atk, opponent = int(row['damage_type_id']), int(row['target_type_id'])
        if atk in types and opponent in types:
            chart[types[atk]][types[opponent]] = int(row['damage_factor']) / 100
    assert all(len(chart[t]) == 18 for t in types.values())
    moves = {}
    for row in rows('moves'):
        mid = int(row['id'])
        if int(row['type_id']) not in types:
            continue
        if mid != STRUGGLE:
            if int(row['effect_id'] or 0) not in BASIC_DAMAGE or row['priority'] != '0':
                continue
            if int(row['damage_class_id']) not in (2, 3) or not 15 <= int(row['power'] or 0) <= 100:
                continue
            if row['accuracy'] and int(row['accuracy']) < 75:
                continue
        moves[mid] = {'id': row['identifier'], 'name': move_names[mid], 'type': types[int(row['type_id'])],
                      'power': int(row['power']), 'accuracy': int(row['accuracy'] or 100), 'pp': int(row['pp']),
                      'category': 'physical' if row['damage_class_id'] == '2' else 'special'}
    moves[STRUGGLE]['fallback'] = True
    learned = load_sets(rows('pokemon_moves'), default_ids, moves.keys() - {STRUGGLE})

    form_names = map_labels(rows('pokemon_form_names'), 'pokemon_form_id', field='pokemon_name')
    regional_parents = {}
    for row in rows('pokemon_evolution'):
        required = form_names.get(int(row['required_pokemon_form_id'] or 0))
        if required and any(region in required for region in ('Galar', 'Hisui', 'Paldea', 'Alola')):
            if not row['evolved_pokemon_form_id']:
                regional_parents[int(row['evolved_species_id'])] = required

    entries, used = [], {STRUGGLE}
    for sid, spec in sorted(dex.items()):
        form = forms[sid]
        pid = int(form['id'])
        stats = [stats_by_id[pid][key] for key in range(1, 7)]
        own_types = [v for k, v in sorted(types_by_id[pid].items())]
        # Never combine moves from different games in a single loadout.
        options = next((learned[pid][v] for v in VERSION_ORDER if learned[pid].get(v)), {})
        loadout = choose_moves(own_types, stats, options, moves, chart)
        assert loadout == [STRUGGLE] or set(loadout).issubset(options)
        used.update(loadout)
        entries.append([sid, form['identifier'], spec['identifier'], pokemon_fr[sid], pokemon_en[sid],
                        own_types, stats, [moves[m]['id'] for m in loadout],
                        int(spec['evolution_chain_id']), int(spec['evolves_from_species_id'] or 0),
                        int(form['height']) / 10, int(form['weight']) / 10,
                        [v for k, v in sorted(abilities[pid].items())], regional_parents.get(sid)])

    with (OUT / 'species.js').open('w', encoding='utf-8') as out:
        out.write('// Generated by scripts/build_catalog.py from the pinned PokéAPI data.\n')
        out.write('export const typesFrench = ' + compact({slug: type_names[i] for i, slug in types.items()}) + ';\n')
        nonneutral = {t: {k: v for k, v in row.items() if v != 1} for t, row in chart.items()}
        out.write('export const typeChart = ' + compact(nonneutral) + ';\n')
        out.write('export const moveList = [\n' + ',\n'.join(compact(moves[mid]) for mid in sorted(used)) + '\n];\n')
        out.write('export const entries = [\n' + ',\n'.join(compact(entry) for entry in entries) + '\n];\n')

    # A few cacheable modules keep the number of HTTP requests independent of
    # the number of cards on screen. Every URL decodes to a standalone bitmap.
    per_pack = 100
    for start in range(0, len(entries), per_pack):
        part = entries[start:start + per_pack]
        with (OUT / f'sprites-{start // per_pack + 1}.js').open('w', encoding='utf-8') as out:
            out.write('// Lossless local PokéAPI sprites, regenerated by scripts/build_catalog.py.\nexport default {\n')
            pairs = []
            for entry in part:
                sid = entry[0]
                filename = f'{sid}.png'
                pair = [compact_sprite(sprite_dir / filename), compact_sprite(sprite_dir / 'back' / filename)]
                pairs.append(f'  {sid}: {compact(pair)}')
            out.write(',\n'.join(pairs) + '\n};\n')
    print(f'{len(entries)} species, {len(used)} moves, {len(chains)} evolution families.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv', type=Path)
    parser.add_argument('sprites', type=Path)
    args = parser.parse_args()
    build(args.csv, args.sprites)
