# Model generalization

The original test split is unchanged.

- Unseen scenario: `night_mule` contains only fraudulent rows, so ROC-AUC is undefined. Use recall, false negatives, and the score distribution in `ml/artifacts/hybrid_v2_metrics.json`.
- Unseen accounts: the V2 script reports supervised metrics for test users who do not appear in the training slice, when both classes are present.
- Stacking was fit without the test set. It still failed to generalize better than the forest.
- Protected attributes are not features. `compute_features` drops events that are not strictly earlier.

A mixed-class stress set beyond the existing test split was not generated as a new file in this pass. The existing test split already mixes legitimate and fraudulent rows; `night_mule` does not.
