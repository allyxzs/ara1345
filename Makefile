.PHONY: build test demo grafico serve assets check clean
build:
	./bin/ara1345 --version
test:
	node --test tests/*.test.ts
demo:
	./bin/ara1345 demo
grafico:
	./bin/ara1345 grafico > assets/grafico.svg
serve:
	./bin/ara1345 serve
assets:
	python3 tools/make_assets.py
check: test
	./bin/ara1345 grafico > /tmp/ara1345-grafico-check.svg
	diff assets/grafico.svg /tmp/ara1345-grafico-check.svg
	./bin/ara1345 demo > /dev/null
	./bin/ara1345 curate exemplo/acervo.json > /dev/null
clean:
	rm -rf node_modules dist __pycache__ tools/__pycache__
