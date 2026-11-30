# ==============================================================================
# AsciiDoc Template Helper — GNU Make 构建工具（适配 Linux / macOS / WSL）
#
# 支持两条文档编译路径 + Tauri 桌面应用开发/打包：
#   make pdf        路径 1：asciidoctor-pdf 结合 YAML 主题直接输出 PDF
#   make latex      路径 2a：转译为 LaTeX (.tex)
#   make latex-pdf  路径 2b：转译为 LaTeX 并调用 XeLaTeX 编译中文 PDF
#   make all        同时执行两条 PDF 构建路径
#   make check      检查本地构建工具链
#   make clean      清理文档输出目录
#   make app-dev    启动 Tauri + Svelte 桌面端开发模式
#   make app-build  打包 Tauri + Svelte 桌面端应用
# ==============================================================================

DOC            ?= templates/sample.adoc
THEME          ?= templates/cjk-modern-theme.yml
OUT_DIR        ?= docs-out
FONTS_DIR      ?= /usr/share/fonts;/usr/local/share/fonts;$(HOME)/.local/share/fonts;GEM_FONTS_DIR
LATEX_PREAMBLE ?= templates/latex-preamble.tex
LATEX_TOOL     ?= pandoc

BASE_NAME      := $(basename $(notdir $(DOC)))
DIRECT_PDF     := $(OUT_DIR)/$(BASE_NAME).pdf
DOCBOOK_XML    := $(OUT_DIR)/$(BASE_NAME).xml
LATEX_TEX      := $(OUT_DIR)/$(BASE_NAME).tex
LATEX_JOB      := $(BASE_NAME)-latex
LATEX_PDF      := $(OUT_DIR)/$(LATEX_JOB).pdf

ASCIIDOCTOR      ?= asciidoctor
ASCIIDOCTOR_PDF  ?= asciidoctor-pdf
ASCIIDOCTOR_TEX  ?= asciidoctor-latex
PANDOC           ?= pandoc
XELATEX          ?= xelatex
PNPM             ?= pnpm

PANDOC_FLAGS := -f docbook -t latex --standalone --top-level-division=section \
	--number-sections --toc -V documentclass=article -V fontsize=11pt

.PHONY: help check pdf latex latex-pdf all clean app-dev app-build

help:
	@echo "AsciiDoc Template Helper — 类 Linux 构建工具 (Makefile)"
	@echo ""
	@echo "文档构建目标:"
	@echo "  make pdf         - 路径 1：使用 asciidoctor-pdf 直接输出 PDF"
	@echo "  make latex       - 路径 2a：将 AsciiDoc 转译为 LaTeX (.tex)"
	@echo "  make latex-pdf   - 路径 2b：转译为 LaTeX 并调用 XeLaTeX 编译中文 PDF"
	@echo "  make all         - 同时生成直接 PDF 与 LaTeX 精排 PDF"
	@echo "  make check       - 检查编译依赖是否齐全"
	@echo "  make clean       - 清理输出目录 ($(OUT_DIR))"
	@echo ""
	@echo "桌面应用目标:"
	@echo "  make app-dev     - 启动 Tauri + Svelte 开发窗口"
	@echo "  make app-build   - 编译 Tauri + Svelte 发行包"
	@echo ""
	@echo "常用参数覆盖示例:"
	@echo "  make pdf DOC=my-doc.adoc THEME=my-theme.yml"
	@echo "  make latex-pdf LATEX_TOOL=asciidoctor-latex"

$(OUT_DIR):
	@mkdir -p "$(OUT_DIR)"

check:
	@echo "==> 检查 AsciiDoc / PDF / LaTeX / Tauri 工具链"
	@for cmd in $(ASCIIDOCTOR) $(ASCIIDOCTOR_PDF) $(PANDOC) $(XELATEX) $(ASCIIDOCTOR_TEX) $(PNPM) cargo; do \
		if command -v $$cmd >/dev/null 2>&1; then \
			printf "[OK]   %-18s -> %s\n" "$$cmd" "$$(command -v $$cmd)"; \
		else \
			printf "[MISS] %-18s (未安装)\n" "$$cmd"; \
		fi; \
	done

# --- 路径 1：asciidoctor-pdf 直接输出 PDF ---
pdf: $(OUT_DIR)
	@echo "==> [路径 1] asciidoctor-pdf 直接输出 PDF -> $(DIRECT_PDF)"
	$(ASCIIDOCTOR_PDF) \
		-a scripts=cjk \
		-a pdf-theme="$(THEME)" \
		-a pdf-fontsdir="$(FONTS_DIR)" \
		-o "$(DIRECT_PDF)" \
		"$(DOC)"
	@echo "[OK] 直接 PDF 构建完成: $(DIRECT_PDF)"

# --- 路径 2a：转译为 LaTeX ---
latex: $(OUT_DIR)
ifeq ($(LATEX_TOOL),asciidoctor-latex)
	@echo "==> [路径 2a] asciidoctor-latex 转译 -> $(LATEX_TEX)"
	$(ASCIIDOCTOR_TEX) -b latex -o "$(LATEX_TEX)" "$(DOC)"
else
	@echo "==> [路径 2a] AsciiDoc -> DocBook5 -> Pandoc LaTeX -> $(LATEX_TEX)"
	$(ASCIIDOCTOR) -b docbook5 -o "$(DOCBOOK_XML)" "$(DOC)"
	@if [ -f "$(LATEX_PREAMBLE)" ]; then \
		$(PANDOC) $(PANDOC_FLAGS) -H "$(LATEX_PREAMBLE)" -o "$(LATEX_TEX)" "$(DOCBOOK_XML)"; \
	else \
		$(PANDOC) $(PANDOC_FLAGS) -o "$(LATEX_TEX)" "$(DOCBOOK_XML)"; \
	fi
endif
	@echo "[OK] LaTeX 源码生成完成: $(LATEX_TEX)"

# --- 路径 2b：XeLaTeX 编译 PDF ---
latex-pdf: latex
	@echo "==> [路径 2b] XeLaTeX 二次编译 -> $(LATEX_PDF)"
	@cd "$(OUT_DIR)" && \
		$(XELATEX) -interaction=nonstopmode -halt-on-error -jobname="$(LATEX_JOB)" "$(notdir $(LATEX_TEX))" >/dev/null && \
		$(XELATEX) -interaction=nonstopmode -halt-on-error -jobname="$(LATEX_JOB)" "$(notdir $(LATEX_TEX))" >/dev/null
	@echo "[OK] LaTeX 路径 PDF 构建完成: $(LATEX_PDF)"

all: pdf latex-pdf

clean:
	@echo "==> 清理构建目录: $(OUT_DIR)"
	@rm -rf "$(OUT_DIR)"
	@echo "[OK] 清理完成"

app-dev:
	$(PNPM) tauri dev

app-build:
	$(PNPM) tauri build
