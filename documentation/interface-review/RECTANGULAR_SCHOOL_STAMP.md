# Rectangular school stamp

Updated the shared stamp to match the supplied rectangular reference: rounded navy border, school heading, divider, two stars, red document date and `P.O. BOX 12 - 40123, KISUMU` address.

- New editable SVG and transparent PNG assets are stored in `Frontend/smartshule/public/assets/` with the `grace-seeds-school-stamp-rectangular` prefix. The PNG is rasterized from the SVG; its date area is intentionally empty for the application's document date.
- `utils/schoolStamp.ts` supplies the rectangular proportions and date placement to print HTML and PDF exports. Rotation is zero; PDF drawing no longer uses a rotation or scaling matrix.
- `components/common/SchoolStamp.tsx` uses the same design and dimensions. Its layout reserves the rendered stamp's actual space rather than enlarging it outside its box.
- Date formatting remains in Africa/Nairobi time, and ink/background transparency is preserved. Original circular image files remain available; saved document snapshots are not rewritten.

Verification: the generated PNG and a rasterized PDF preview were inspected. Stamp/date/transparency tests, report-card signature tests, reading-view PDF tests, frontend TypeScript and build checks were run. PDF inspection caught and corrected a date alignment error caused by the former advanced graphics coordinate mode.

No database changes or production deployment are part of this change.
