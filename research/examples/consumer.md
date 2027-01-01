# Workshop notes

The demo consumer processed a payment twice after a restart. The source replayed offset 42.
The projection had already recorded the payment when the process stopped.
