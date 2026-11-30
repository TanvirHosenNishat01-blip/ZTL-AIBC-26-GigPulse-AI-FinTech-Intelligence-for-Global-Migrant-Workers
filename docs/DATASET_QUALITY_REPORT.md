# Dataset quality

The generator remains `gigpulse-synth-1`, seed 42, 102,370 rows, about 1.66% positive.

Checks that the code already enforces:

- Labels and scenario names are not model columns.
- Features for an event ignore later rows.
- `night_mule` is removed from train and validation inside the trainer.

The all-positive night-mule slice is a generator artifact. It can measure recall and score spread. It cannot support ROC-AUC. That limitation is now stated next to the metric instead of being left as a null AUC without explanation.

No duplicate label column was found in `MODEL_FEATURES`.
