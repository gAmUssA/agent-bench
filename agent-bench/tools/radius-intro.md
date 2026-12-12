This page repeats the suite from [Local coding agents on a Mac Studio M5 Max](local-engines-suite) with hosted models. The tasks, prompts, agent (pi 1.10.0) and automated checks are the same, and the task descriptions on that page apply here. Ledger, shop, planner and monorepo are small Python fixes judged by hidden tests. The weather app, Flappy Bird, the Benford page and the Benford page with a Rust backend are built from nothing and judged by a check the model never sees.

The models are the open-weight ones in Radius's price table that my plan includes, plus Flint, which Radius offers free. I reached them through the gateway after `pi auth login radius`. Only the build and the check run on the Mac, so the times include network and the provider's queueing. They say nothing about how the same model would run on your own hardware.

Each model ran each task once, one model at a time, overnight (23:57 to 06:14). One run per model is a sample, not a measurement.
