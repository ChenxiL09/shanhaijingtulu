class_name InkTheme
extends RefCounted

## Unified《雾山五行》水墨国漫 visual tokens, variable fonts and engraved nine-slice frames.

const INK_CORE := Color("#141210")
const INK_MID := Color("#252832")
const INK_WASH := Color("#4A525E")
const DESK_DEEP := Color("#12151C")
const DESK_MID := Color("#1C212A")
const DESK_EDGE := Color("#303847")
const PAPER := Color("#F4EFE3")
const PAPER_WARM := Color("#E8DEC6")
const PAPER_DEEP := Color("#D6C7AA")

const CINNABAR := Color("#DE4330")
const CINNABAR_HI := Color("#F4624B")
const CINNABAR_DEEP := Color("#851E15")
const JADE := Color("#289A7F")
const JADE_HI := Color("#78E0BB")
const JADE_DEEP := Color("#155849")
const AZURE := Color("#2A7CC6")
const AZURE_DEEP := Color("#184878")
const AMBER := Color("#E8A628")
const AMBER_HI := Color("#FFD588")
const AMBER_DEEP := Color("#8F5A0E")
const BRONZE := Color("#4E6F64")
const WOOD := Color("#6E4E36")
const SPECIAL_PURPLE := Color("#9656DE")

const ELEMENT_PALETTE: Dictionary = {
	"metal": [Color("#2B1E12"), Color("#E6A229"), Color("#FFE178"), Color("#FFFBE6")],
	"wood":  [Color("#0E291D"), Color("#25A864"), Color("#8CF298"), Color("#EEFFD9")],
	"water": [Color("#0B2038"), Color("#137573"), Color("#59C4AF"), Color("#EDFFFF")],
	"fire":  [Color("#3B0B0B"), Color("#EA3C22"), Color("#FFA133"), Color("#FFF6BA")],
	"earth": [Color("#2A1A12"), Color("#BC6F35"), Color("#F0BC73"), Color("#FFF0CC")],
	"wild":  [Color("#241136"), Color("#9E4CE8"), Color("#56E8FF"), Color("#FFF5D6")],
	"blood": [Color("#2C080E"), Color("#C9242E"), Color("#FF644F"), Color("#FFE6B8")],
	"jade":  [Color("#092424"), Color("#1FA088"), Color("#68F2D6"), Color("#ECFFF9")],
	"thunder": [Color("#161238"), Color("#C08729"), Color("#FFDA77"), Color("#FFFFDE")],
	"void":  [Color("#10061C"), Color("#6E2EC4"), Color("#D08AFF"), Color("#FFF7FF")],
	"rose":  [Color("#3A0E2D"), Color("#D64388"), Color("#FF98C9"), Color("#FFF4E8")],
}

const ACT_PALETTES: Array = [
	# 卷一 · 南山经 (青岚暮山)
	{"sky_top": Color("#3A5552"), "sky_mid": Color("#72928A"), "sky_low": Color("#C2CEC0"), "far": Color("#2A4245"), "mid": Color("#203437"), "near": Color("#162124"), "sun": Color("#DF462E"), "mist": Color("#C9D9CB"), "ambient": Color("#F0F4F2")},
	# 卷二 · 西山经 (赤霞枯岭)
	{"sky_top": Color("#4D2A24"), "sky_mid": Color("#9A5038"), "sky_low": Color("#DFAA7D"), "far": Color("#472A27"), "mid": Color("#321F1D"), "near": Color("#1E1514"), "sun": Color("#F4B242"), "mist": Color("#E6B995"), "ambient": Color("#F8EAE0")},
	# 卷三 · 北山经 (玄雪寒崖)
	{"sky_top": Color("#24394E"), "sky_mid": Color("#507492"), "sky_low": Color("#B7CEDC"), "far": Color("#223446"), "mid": Color("#182534"), "near": Color("#101720"), "sun": Color("#7CE6F8"), "mist": Color("#C5DCE7"), "ambient": Color("#EBF3F7")},
	# 卷终 · 大荒海内经 (混沌墨渊)
	{"sky_top": Color("#201830"), "sky_mid": Color("#4A3360"), "sky_low": Color("#8B658E"), "far": Color("#211A2E"), "mid": Color("#171222"), "near": Color("#0F0C16"), "sun": Color("#EA453A"), "mist": Color("#9D7FA6"), "ambient": Color("#EAE2F0")},
]

const GILT := Color("#D3A563")
const IVORY := Color("#FFF5DB")
const LACQUER := Color("#213531")
static var _fonts: Dictionary = {}
static var _skins: Dictionary = {}

static func _weight(family: String, weight: int, embolden: float = 0.0) -> Font:
	var key := family + str(weight)
	if not _fonts.has(key):
		var variant := FontVariation.new()
		variant.base_font = load("res://assets/fonts/" + family + ".ttf")
		if weight > 0:
			variant.variation_opentype = {0x77676874: weight}
		variant.variation_embolden = embolden
		if family == "Outfit":
			variant.fallbacks = [font_sans_bold()]
		_fonts[key] = variant
	return _fonts[key]

static func font_brush() -> Font:
	return _weight("MaShanZheng-Regular", 0, 0.08)

static func font_sans() -> Font:
	return _weight("NotoSansSC", 600)

static func font_sans_bold() -> Font:
	return _weight("NotoSansSC", 700)

static func font_serif() -> Font:
	return _weight("NotoSerifSC", 650)

static func font_serif_bold() -> Font:
	return _weight("NotoSerifSC", 800)

static func font_num() -> Font:
	return _weight("Outfit", 850)

static func font_num_heavy() -> Font:
	return _weight("Outfit", 900)

static func elem_colors(el: String) -> Array:
	return ELEMENT_PALETTE.get(el, ELEMENT_PALETTE["metal"])

# Cached corners stay at native resolution. Only the grain between them tiles.
static func _skin(bg: Color, rim: Color, cut: int) -> Texture2D:
	var key := bg.to_html() + rim.to_html() + str(cut)
	if _skins.has(key):
		return _skins[key]
	var img := Image.create(96, 96, false, Image.FORMAT_RGBA8)
	var rng := RandomNumberGenerator.new()
	rng.seed = 217
	var light := bg.get_luminance() > 0.55
	var metal := Color("#A97D42") if light else GILT.lerp(rim, 0.16)
	for y in 96:
		var v := mini(y, 95 - y)
		var fibre := rng.randf_range(-0.012, 0.012)
		for x in 96:
			var u := mini(x, 95 - x)
			var d := mini(mini(u, v), u + v - cut)
			if d < 0: continue
			var grain := fibre + rng.randf_range(-0.023, 0.023)
			var col := bg * (1.0 - 0.22 * exp(-d * 0.22))
			if d == 0: col = Color("#140F0D")
			elif d == 1: col = metal.lightened(0.36) if y < 48 else metal.darkened(0.32)
			elif d == 2: col = Color("#674529")
			elif d == 4: col = metal.lerp(bg, 0.44)
			elif u < 16 and v < 16 and (u + v == 17 or u + v == 21 or (u in [7, 12] and v in [7, 12])): col = metal
			elif d == 5 and y < 48: col = bg.lightened(0.09)
			col += Color(grain, grain, grain * 0.9, 0)
			col.a = bg.a
			img.set_pixel(x, y, col)
	_skins[key] = ImageTexture.create_from_image(img)
	return _skins[key]

static func box(bg: Color, border: Color = INK_CORE, _border_w: int = 3, radius: int = 12, depth: int = 0, _depth_col: Color = INK_CORE, pad_h: int = 14, pad_v: int = 8) -> StyleBoxTexture:
	var sb := StyleBoxTexture.new()
	sb.texture = _skin(bg, border, clampi(radius, 2, 12))
	for side in [SIDE_LEFT, SIDE_TOP, SIDE_RIGHT, SIDE_BOTTOM]:
		sb.set_texture_margin(side, 16)
		sb.set_content_margin(side, pad_h if side in [SIDE_LEFT, SIDE_RIGHT] else pad_v)
	sb.axis_stretch_horizontal = StyleBoxTexture.AXIS_STRETCH_MODE_TILE
	sb.axis_stretch_vertical = StyleBoxTexture.AXIS_STRETCH_MODE_TILE
	sb.expand_margin_bottom = minf(3.0, depth * 0.4)
	return sb

static func style_button(btn: Button, variant: String = "secondary", font_size: int = 22) -> void:
	btn.focus_mode = Control.FOCUS_NONE
	btn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	var bg: Color = {"primary": Color("#A33223"), "accent": Color("#EDC281"), "dark": LACQUER, "ghost": PAPER_WARM, "danger": Color("#722426"), "icon": LACQUER}.get(variant, Color("#195449"))
	var light := variant in ["ghost", "accent"]
	var fg := INK_CORE if light else IVORY
	var pad := 9 if font_size <= 20 else 15
	for mode in ["normal", "hover", "pressed", "disabled"]:
		var tint: Color = {"hover": bg.lightened(0.12), "pressed": bg.darkened(0.18), "disabled": Color("#47423C")}.get(mode, bg)
		btn.add_theme_stylebox_override(mode, box(tint, GILT, 2, 9, 3, INK_CORE, pad, 6))
	for prop in ["font_color", "font_hover_color", "font_pressed_color"]:
		btn.add_theme_color_override(prop, fg)
	btn.add_theme_color_override("font_disabled_color", PAPER_DEEP)
	btn.add_theme_font_override("font", font_brush() if variant == "primary" else font_serif_bold())
	btn.add_theme_font_size_override("font_size", font_size)
	btn.add_theme_color_override("font_outline_color", INK_CORE)
	btn.add_theme_constant_override("outline_size", 0 if light else 3)

static func apply_label(lbl: Label, size: int = 20, col: Color = PAPER, kind: String = "sans", outline: int = 0, outline_col: Color = INK_CORE) -> void:
	match kind:
		"brush": lbl.add_theme_font_override("font", font_brush())
		"serif": lbl.add_theme_font_override("font", font_serif_bold() if size >= 19 else font_serif())
		"heavy": lbl.add_theme_font_override("font", font_num_heavy())
		"bold": lbl.add_theme_font_override("font", font_sans_bold())
		"num": lbl.add_theme_font_override("font", font_num())
		_: lbl.add_theme_font_override("font", font_sans())
	lbl.add_theme_font_size_override("font_size", size)
	lbl.add_theme_color_override("font_color", col)
	if outline > 0:
		lbl.add_theme_color_override("font_outline_color", outline_col)
		lbl.add_theme_constant_override("outline_size", outline)

static func make_world_environment() -> WorldEnvironment:
	var we := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_CANVAS
	# LINEAR preserves exact rice-paper & mineral-ink hues while keeping HDR > 1.0 selective Bloom!
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	env.glow_enabled = true
	env.glow_hdr_threshold = 1.25
	env.glow_intensity = 0.32
	env.glow_bloom = 0.08
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN
	env.set_glow_level(0, 1.0)
	env.set_glow_level(1, 0.72)
	env.set_glow_level(2, 0.32)
	we.environment = env
	return we

static func fitting(atlas: int) -> AtlasTexture:
	var piece := AtlasTexture.new()
	piece.atlas = preload("res://assets/art/bronze.png")
	piece.region = [Rect2(5,0,614,611), Rect2(630,0,620,614), Rect2(0,625,622,624), Rect2(650,628,574,613)][atlas]
	piece.filter_clip = true
	return piece

static func label_at(parent: Node, area: Rect2, text: String, px: int, color: Color = IVORY, face: String = "serif", stroke: int = 0) -> Label:
	var l := Label.new()
	l.text = text
	l.position = area.position
	l.size = area.size
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	apply_label(l,px,color,face,stroke)
	parent.add_child(l)
	return l

static func panel_at(parent: Node, area: Rect2, bg: Color = LACQUER) -> Panel:
	var plaque := Panel.new()
	plaque.position = area.position
	plaque.size = area.size
	plaque.mouse_filter = Control.MOUSE_FILTER_IGNORE
	plaque.add_theme_stylebox_override("panel", box(bg,GILT,2,11,2))
	parent.add_child(plaque)
	return plaque

static func texture_at(parent: Node, area: Rect2, tex: Texture2D) -> TextureRect:
	var image := TextureRect.new()
	image.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	image.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	image.position = area.position
	image.size = area.size
	image.texture = tex
	image.mouse_filter = Control.MOUSE_FILTER_IGNORE
	parent.add_child(image)
	return image

static func lacquer(parent: Node, area: Rect2, color: Color, border: bool = true) -> ColorRect:
	var r := ColorRect.new()
	r.position = area.position
	r.size = area.size
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://shaders/ink_panel.gdshader")
	mat.set_shader_parameter("extent", r.size)
	mat.set_shader_parameter("base", color)
	mat.set_shader_parameter("border", border)
	r.material = mat
	parent.add_child(r)
	return r
