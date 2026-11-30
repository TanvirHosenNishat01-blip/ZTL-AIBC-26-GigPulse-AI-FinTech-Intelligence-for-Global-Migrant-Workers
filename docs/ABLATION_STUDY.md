# Ablation

The four detectors were scored on the same chronological test slice. Thresholds and hybrid weights were chosen on validation F2, then frozen.

Supervised ML has the highest F2 (0.834). Rules alone and the isolation forest alone are weaker (F2 0.347 and 0.376). The hybrid raises PR-AUC relative to the isotonic ML probabilities (0.699 versus 0.645) and lowers Brier (0.067 versus 0.076), but it cuts recall and therefore F2 (0.465).

On this synthetic set, the forest is the better ranking detector and the hybrid is a more conservative review score. The product still shows all three components so an analyst can see which one fired. The weights are experimental, stored on the active policy, and are not a regulatory standard.
