.PHONY: deps lint typecheck test build verify

deps:
	cargo fetch --locked --target "$$(rustc -vV | awk '/^host:/{print $$2}')"

lint:
	cargo fmt --check
	cargo clippy --locked --all-targets -- -D warnings

typecheck:
	cargo check --locked --all-targets

test:
	cargo test --locked
	cargo build --locked --target-dir target
	python3 -B -m unittest discover -s tests -v

build:
	cargo build --locked --release

verify: deps lint typecheck test build
