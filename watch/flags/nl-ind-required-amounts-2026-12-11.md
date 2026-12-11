# Watch flag: nl-ind-required-amounts — changed
- url: https://ind.nl/en/required-amounts-income-requirements
- kind: value-source
- date: 2026-12-11
- old: c934228af7bf4515ca20354469c59d1cde8ca57534fa2eb53e006f004a05a646
- new: 71e04498d818d75bfa93b619b8a7c9a68bb35ef2ae8bbcb121d6cd6d42c57c8a

Intent: Backs all NL amounts (HSM EUR 5,942 / 4,357; Blue Card EUR 5,942; researcher EUR 1,635.90). HSM/Blue Card amounts change every 1 January; most other norms change 1 January AND 1 July. Sliced from the paid-employment section to the medical-treatment one — every amount this dataset quotes sits between them. Same reason as the IND route pages: a shell answer carries no marker, so it reports unreachable instead of a change that would put all sixteen NL quotes into `missing`.

The page now reads, around the first difference (cut where the page goes on):
```text
2026. Gross SV salary per month without holiday allowance €2.337,00 Gross SV salary per month with holiday allowance €2.523,96 SV salary is the social security salary (in Dutch: s
```

Update the dataset value(s) with quote + retrieval date; move the old value into history.
