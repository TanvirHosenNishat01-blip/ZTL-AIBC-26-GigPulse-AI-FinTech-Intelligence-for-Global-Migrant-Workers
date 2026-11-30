# Dataset card

## Fraud events

- File: `datasets/fraud_events.csv` and features in `datasets/fraud_features.csv`.
- Generator: `gigpulse-synth-1`, seed 42, 102,370 rows.
- Provenance: `datasets/fraud_provenance.json`.
- Channels: gig payout, wallet, bank, instant payout, remittance, expenses.
- About 1.66% of rows are labeled fraudulent.
- Families include ordinary activity, holiday bonuses, device replacement, travel, takeover bursts, remittance spikes, instant-payout bursts, duplicate payouts, and a late `night_mule` family that is kept out of training.
- A 2,000-row sample is `datasets/fraud_demo_sample.csv`.
- PaySim was not merged. PaySim is a mobile-money step simulator with a different schema. Mixing it in without a mapping would invent a joint distribution this project does not have.

## Income rows

`datasets/income_shifts.csv` has 8,000 synthetic hourly rows. The target is a noisy function of platform, hour, demand, weather, and deadhead miles. It is not a record from Uber, Lyft, DoorDash, Instacart, or Amazon Flex.

Protected attributes are not generated and are rejected if a rule names them.
