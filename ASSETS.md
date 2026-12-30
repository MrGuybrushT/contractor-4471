# Registro dei materiali

Si accettano materiali originali, in CC0 o in CC BY (con attribuzione). Esclusi NC, ND e uso solo editoriale. Ogni file multimediale nel repository deve avere una riga qui.
Nessun modello, suono o immagine proviene da altri giochi o riproduce veicoli e marchi esistenti.

## Nel repository

| File | Origine | Licenza |
| --- | --- | --- |
| `docs/bozzetti/` | Fotogrammi della scena di prova. Insegne e composizione originali; auto e ambiente con i materiali elencati sotto | CC BY-SA 4.0 |
| `public/a/m/`, `public/a/t/`, `public/a/h/` | Poly Haven, ricompressi e alleggeriti; il cielo è ricolorato | CC0 |
| `public/a/facciate_d.webp`, `public/a/facciate_n.webp` | Immagini dei moduli di facciata Poly Haven | CC0 |
| `public/a/fuoristrada.glb`, `public/a/berlina.glb` | Daniel Zhabotinsky, dettagli sotto | CC BY 4.0 |
| `tools/pianta/dati/`, `src/data/quartieri/` | OpenStreetMap, dettagli sotto | ODbL 1.0 |
| `public/a/fonts/` | Caratteri elencati sotto, testo della licenza in `OFL.txt` | SIL OFL 1.1 |

I suoni sono sintetizzati dal codice.

## Materiali di terzi

Provengono tutti da [Poly Haven](https://polyhaven.com), licenza [CC0](https://polyhaven.com/license). L'attribuzione non è
obbligatoria, la gratitudine sì.

- **Modelli:** `modular_urban_apartments_facade`, `modular_factory_facade`, `modular_fire_escape`, `concrete_road_barrier_02`, `street_lamp_01`, `trashbag`, `old_tyre`, `covered_car`, `barrel_03`, `Barrel_01`, `metal_jerrycan_green`, `exterior_aircon_unit`, `utility_box_02`, `shrub_02`, `weed_plant_02`, `grass_medium_01`, `cardboard_box_01`, `metal_trash_can`, `barrel_stove`, `plastic_monobloc_chair_01`, `wooden_crate_02`, `water_manhole_cover`, `dead_quiver_trunk`
- **Texture:** `asphalt_02`, `road_damaged_clean`, `concrete_pavement_02`, `concrete_wall_008`, `red_brick_plaster_patch_02`, `corrugated_iron_02`, `rusty_metal_02`, `rust_coarse_01`, `rubble`, `cracked_concrete_wall`, `broken_brick_wall`, `rebar_reinforced_concrete`, `mud_cracked_dry_riverbed_002`, `rusty_metal_sheet`
- **Cielo:** `kloppenheim_07_puresky`, ricolorato

## Auto

Modelli di Daniel Zhabotinsky, licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), presi dai sorgenti del
repository [daranjacquet/open-road](https://github.com/daranjacquet/open-road) e verificati sulla pagina originale.

| Uso | Modello | Modifiche |
| --- | --- | --- |
| Fuoristrada, auto principale | [Bokaroo '67](https://sketchfab.com/3d-models/bokaroo-67-low-poly-model-22015d1863d6455aa31cfd738b972c50) | Fregi e targhe rimossi, materiali rifatti |
| Carcasse e due berline guidabili | [Thunderbolt '96](https://sketchfab.com/3d-models/thunderbolt-96-low-poly-model-25a4ff2002834ec1b4441c57ecd7ca9f) | Ricorda un'auto reale: usarla solo deformata e senza alettone, cofano, paraurti anteriore e fari. Le due guidabili hanno un muso proprio, saldato con tubi e faretti spaiati |

## Piante di quartieri

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licenza [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/),
scaricate dalla distribuzione [Overture Maps](https://docs.overturemaps.org/attribution/) 2026-12-16.0 tenendo solo gli elementi che provengono da OpenStreetMap.

| File | Contenuto | Modifiche |
| --- | --- | --- |
| `tools/pianta/dati/navigli.json` | Strade, edifici, acque e parchi dei Navigli, Milano | Solo ritaglio della zona |
| `src/data/quartieri/navigli.json` | Pianta del primo quartiere | Come sopra, con nomi inventati e canale allargato e prosciugato |
| `tools/pianta/dati/bovisa.json` | Strade, binari ed edifici della Bovisa, Milano | Solo ritaglio della zona |
| `tools/pianta/dati/isola.json` | Strade, binari, edifici, acque e parchi dell'Isola, Milano | Solo ritaglio della zona |
| `src/data/quartieri/isola.json` | Pianta del secondo quartiere | Come sopra, con nomi inventati |
| `tools/pianta/dati/monumentale.json` | Strade, binari, edifici, acque e parchi attorno al Cimitero Monumentale, Milano | Solo ritaglio della zona |
| `src/data/quartieri/monumentale.json` | Pianta del quarto quartiere | Come sopra, con nomi inventati e tombe generate |
| `tools/pianta/dati/milano2.json` | Strade, edifici, acque e parchi di Milano 2, Segrate | Solo ritaglio della zona |
| `src/data/quartieri/milano2.json` | Pianta del quinto quartiere | Come sopra, con nomi inventati e laghi ingranditi |
| `src/data/quartieri/bovisa.json` | Pianta del terzo quartiere | Ruotata, rimpicciolita e semplificata da `tools/pianta/costruisci.py`; nomi delle vie inventati |

Tutti questi file sono una banca dati derivata e restano sotto ODbL: chi li modifica e li distribuisce deve usare la stessa licenza e
mantenere l'attribuzione. Il codice che li legge resta sotto AGPL-3.0.

## Caratteri

| Carattere | Pacchetto | Licenza |
| --- | --- | --- |
| Oswald | `@fontsource/oswald` | SIL OFL 1.1 |
| Caveat Brush | `@fontsource/caveat-brush` | SIL OFL 1.1 |
| Saira Stencil One | `@fontsource/saira-stencil-one` | SIL OFL 1.1 |
