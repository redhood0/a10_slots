# 骰子厅主持人肖像

`dice-hosts.png` 由内置 imagegen 生成。原图为 1536 × 1024 像素，按横向三等分可得三张 512 × 1024 像素的肖像。以左上角为原点，三位主持人的脸部中心约为 (291, 272)、(790, 266)、(1288, 270)。

## 初始提示词

```text
Use case: stylized-concept
Asset type: Original game host portrait sprite sheet for a 1930s Shanghai card and dice lounge.
Primary request: Create a single full-bleed 3:2 landscape illustration, 1536 x 1024. Three distinct original adult Chinese hosts in a seamless side-by-side row of three equal-width waist-up portraits, each welcoming the viewer directly with a warm, charismatic smile.
Composition: This image will be sliced vertically at exactly 1/3 and 2/3 into three separate tall portraits. Center each face precisely at x=16.7%, 50%, 83.3% of the full canvas and around y=30%. Each subject fills their own third from just above the crown to the waist. Keep all hair, accessories, shoulders, arms and clothing safely inside their own third. Slightly turn their torsos for natural posture while keeping each face toward the viewer, with clear breathing space between subjects. Hands below crop. Level camera. Consistent scale and eye lines.
Left third: An elegant woman about 31, almond eyes and arched brows, glossy jet-black finger waves in a low curled updo, exquisite gold hairpin, jade drop earrings. Deep emerald silk qipao with a high mandarin collar, delicate gold botanical embroidery and frog closures. Poised, knowing smile.
Middle third: A debonair man about 34 with a defined jaw, neatly swept-back black hair and a confident friendly grin. Tailored ivory dinner jacket, white shirt, burgundy bow tie and matching pocket square.
Right third: A playful woman about 27 with a rounded face, bright expressive eyes and an exuberant smile, short wavy golden-brown bob, petite feather fascinator, pearl earrings. Wine-red brocade qipao with a high collar and gold piping.
Style: Premium cinematic 3D animated feature character rendering with refined anime-inspired mobile game appeal. Attractive adult proportions, sculpted expressive faces, luminous skin, glossy individually modeled locks, richly detailed fabrics. Clean polished silhouettes that read beautifully at thumbnail size.
Backdrop: A single continuous Art Deco nightclub in old Shanghai behind them, warm mahogany, softly glowing golden sconces and soft-focus brass geometric ornament. Soft flattering key light on faces, glowing amber cinematic rim light on hair, subtle depth of field. Keep background quiet.
Constraints: No text, no lettering, no symbols, no logos, no watermark, no UI. No borders, frames, seams, gutters or divider lines. No foreground objects, furniture in front, props or other people. No overlap across thirds.
```

## 第一次编辑

以初始生成图为输入，拉开人物间距。

```text
Use case: precise-object-edit
Preserve these exact three hosts, their designs, expressions, costumes, pose, and the same Art Deco room, color and lighting. Change only their scale and spacing for the portrait sprite sheet. Zoom out by 35% on ALL THREE so there is LOTS more clear background space between all of the people, as if they stood further apart, showing down to their waists. Keep face centers at 1/6, 1/2 and 5/6 of the image width. Make the man's upper body narrower by turning his torso if needed. Critical: leave visible vertical strips of open background at the one-third and two-thirds points of the canvas, from top to bottom including at elbow level. EACH upper body must be entirely separate, especially the ivory sleeves must stay away from BOTH women. Absolutely no overlap or touching. Keep 3:2 landscape full bleed, no borders, no dividers, no text.
```

## 第二次编辑

以第一次编辑结果为输入，调整半身构图。此轮结果为最终图片。

```text
Use case: precise-object-edit
Fix only the framing. Enlarge each of the three hosts to 155% of their present scale, while keeping them centered at their current horizontal positions. Each character should occupy 80% of their own portrait width, from the top of their hair at 6% of canvas height down to their waist at the very bottom edge. Bring their faces up to the upper third of the picture. Cut off all three figures at the waist with the actual bottom edge of the image. All torsos must extend naturally through the bottom edge. No visible hips, no hands, no floor. Preserve the clear strips of background at 1/3 and 2/3 canvas width so the three hosts remain completely separate. Preserve the same designs, expressions, lighting, background, style, colors and aspect ratio. No text or frames.
```
