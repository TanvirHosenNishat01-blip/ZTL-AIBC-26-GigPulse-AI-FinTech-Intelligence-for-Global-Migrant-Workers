# Risk engine

For one event the engine:

1. Loads earlier events for that user with `occurred_at` strictly before this event.
2. Builds features in `shared/features.py`. The current amount, channel, device, and beneficiary are known at decision time. Later events are ignored even if a caller passes them.
3. Evaluates active rules. A condition is `all`, `any`, or a numeric comparison on an allowed feature. Unknown features, banned attributes, and unknown operators are rejected.
4. Reads the champion forest probability (isotonic-calibrated) and the scaled isolation-forest score.
5. Applies the active policy weights. The seeded policy is replaced with the validation-tuned weights when the bundle is present: 0.60, 0.10, 0.30.
6. Maps the 0–100 score to low / moderate / high / critical at 30 / 60 / 80, then to allow, request verification, flag for review, or simulate hold.
7. Attaches SHAP rows from the forest and a separate sentence for the rules. The text says the association is not a cause and the score is not proof.

The same inputs, model file, and policy row produce the same score. No account is frozen. `simulate_hold` is a label inside this demo.
