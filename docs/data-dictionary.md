# Public record schema (existing release)

records.json is an array of records. Required fields: id (stable identifier), collection (collection ID), title (display title), summary (reviewed factual description), record_type (controlled type), status (review disposition), date (ISO year, full date, or documented YYYY–YYYY year range), date_type (meaning of date), metadata (approved string-valued optional fields), sources (array of source_id, title, URL, locator), attribution and reuse_notice (item-specific rights text). verification-scope.json maps IDs to limits of inspection; records.csv includes the same record data plus verification_scope. No licence is implied for third-party source material. Search format 1 is a compact ten-field array containing id, title, summary, status, stable filename stem, author display, conflict, date, locality and paired source IDs/locators. Dates are not necessarily event or letter dates. Preserve original spelling and macrons.

Search format 2 appends record_type, date_type and joined source titles to each row. The reader accepts format 1 as a compatibility path; type filters require format 2. The index generator must select approved public fields only.

Year filters include records whose documented year range overlaps the selected years. Interpret each date according to `date_type`.
