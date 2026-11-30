from ml.training.train_fraud import train as train_fraud
from ml.training.train_income import train as train_income


def main() -> None:
    train_income()
    train_fraud()


if __name__ == "__main__":
    main()
