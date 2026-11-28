#target "indesign"

(function () {
    var oldInteraction = app.scriptPreferences.userInteractionLevel;
    app.scriptPreferences.userInteractionLevel = UserInteractionLevels.NEVER_INTERACT;

    // 1. INITIALIZE 8-PAGE MOBILE / FOLDABLE DOCUMENT (1080x1920 PX)
    app.scriptPreferences.measurementUnit = MeasurementUnits.PIXELS;
    var doc = app.documents.add();
    doc.viewPreferences.horizontalMeasurementUnits = MeasurementUnits.PIXELS;
    doc.viewPreferences.verticalMeasurementUnits = MeasurementUnits.PIXELS;
    doc.viewPreferences.rulerOrigin = RulerOrigin.PAGE_ORIGIN;

    doc.documentPreferences.properties = {
        pageWidth: 1080,
        pageHeight: 1920,
        facingPages: true,
        pagesPerDocument: 8,
        intent: DocumentIntentOptions.WEB_INTENT
    };

    // Resolve paths relative to this script's location (with absolute fallback)
    var rootPath = "C:/Users/souls/.gemini/antigravity/scratch/chibi-realm-board";
    try {
        var sf = File($.fileName).parent;
        if (sf && sf.exists && File(sf.fsName + "/dist/web-png-2x/ach_grand_master_banner_5of5@2x.png").exists) {
            rootPath = sf.fsName;
        }
    } catch (e) {}

    var assetDir = rootPath + "/dist/web-png-2x/";
    var svgDir   = rootPath + "/svgs/";

    // 2. REGISTER ORE-UI X XBOX X SWOOZ RGB SWATCHES
    function getOrCreateColor(name, rgb) {
        var c = doc.colors.itemByName(name);
        if (!c.isValid) {
            c = doc.colors.add({
                name: name,
                model: ColorModel.PROCESS,
                space: ColorSpace.RGB,
                colorValue: rgb
            });
        }
        return c;
    }

    var cObsidian  = getOrCreateColor("Obsidian_BG", [7, 9, 12]);
    var cPanel     = getOrCreateColor("Panel_Dark", [12, 16, 22]);
    var cPanelAlt  = getOrCreateColor("Panel_Elevated", [18, 24, 32]);
    var cGunmetal  = getOrCreateColor("Gunmetal_Line", [42, 54, 68]);
    var cEmerald   = getOrCreateColor("Xbox_Emerald", [46, 204, 113]);
    var cDarkGreen = getOrCreateColor("Xbox_Dark_Green", [16, 124, 16]);
    var cGold      = getOrCreateColor("Championship_Gold", [241, 196, 15]);
    var cCrimson   = getOrCreateColor("Redstone_Crimson", [255, 42, 42]);
    var cWhite     = getOrCreateColor("Pure_White", [255, 255, 255]);
    var cMuted     = getOrCreateColor("Slate_Muted", [148, 163, 184]);

    // 3. HELPER FUNCTIONS (SHARP 0PX GEOMETRY ENFORCED)
    function makeSharpRect(page, bounds, fillCol, strokeCol, strokeW) {
        var r = page.rectangles.add({
            geometricBounds: bounds,
            fillColor: fillCol || doc.swatches.itemByName("None"),
            strokeColor: strokeCol || doc.swatches.itemByName("None"),
            strokeWeight: strokeW || 0,
            topLeftCornerOption: CornerOptions.NONE,
            topRightCornerOption: CornerOptions.NONE,
            bottomLeftCornerOption: CornerOptions.NONE,
            bottomRightCornerOption: CornerOptions.NONE
        });
        return r;
    }

    function placeAsset(page, filePath, bounds, strokeCol) {
        var box = makeSharpRect(page, bounds, cPanel, strokeCol || cGunmetal, 1.5);
        var f = new File(filePath);
        if (f.exists) {
            try {
                box.place(f);
                box.fit(FitOptions.PROPORTIONALLY);
                box.fit(FitOptions.CENTER_CONTENT);
            } catch (e) {}
        }
        return box;
    }

    function addText(page, bounds, content, fontSize, colorObj, isBold, align) {
        var tf = page.textFrames.add({
            geometricBounds: bounds,
            contents: content,
            topLeftCornerOption: CornerOptions.NONE,
            topRightCornerOption: CornerOptions.NONE,
            bottomLeftCornerOption: CornerOptions.NONE,
            bottomRightCornerOption: CornerOptions.NONE
        });
        tf.textFramePreferences.insetSpacing = [0, 0, 0, 0];
        var story = tf.parentStory;
        story.pointSize = fontSize;
        story.fillColor = colorObj || cWhite;
        story.justification = align || Justification.LEFT_ALIGN;
        try {
            story.appliedFont = app.fonts.itemByName(isBold ? "Consolas\tBold" : "Consolas\tRegular");
        } catch (e) {
            // Fallback to default system sans/mono if Consolas is unavailable
        }
        return tf;
    }

    // Builds an Interactive Multi-State Object (MSO) + Next-State Tap Button
    function createInteractiveToggle(page, msoName, statesData, bounds, btnBounds, btnLabel, btnColor) {
        var mso = page.multiStateObjects.add({
            name: msoName,
            geometricBounds: bounds
        });
        for (var i = 0; i < statesData.length; i++) {
            var st = (i < mso.states.length) ? mso.states[i] : mso.states.add();
            st.name = statesData[i].name;
            var frame = page.rectangles.add({
                geometricBounds: bounds,
                fillColor: cPanel,
                strokeColor: statesData[i].stroke || cEmerald,
                strokeWeight: 2,
                topLeftCornerOption: CornerOptions.NONE,
                topRightCornerOption: CornerOptions.NONE,
                bottomLeftCornerOption: CornerOptions.NONE,
                bottomRightCornerOption: CornerOptions.NONE
            });
            var f = new File(statesData[i].file);
            if (f.exists) {
                try {
                    frame.place(f);
                    frame.fit(FitOptions.PROPORTIONALLY);
                    frame.fit(FitOptions.CENTER_CONTENT);
                } catch (e) {}
            }
            st.addItemsToState([frame]);
        }

        // Interactive Sharp Button to Cycle States on Mobile Tap
        var btn = page.buttons.add({
            geometricBounds: btnBounds,
            name: msoName + "_Btn"
        });
        var btnState = btn.states[0];
        var bg = btnState.rectangles.add({
            geometricBounds: btnBounds,
            fillColor: btnColor || cDarkGreen,
            strokeColor: cEmerald,
            strokeWeight: 2,
            topLeftCornerOption: CornerOptions.NONE,
            topRightCornerOption: CornerOptions.NONE,
            bottomLeftCornerOption: CornerOptions.NONE,
            bottomRightCornerOption: CornerOptions.NONE
        });
        var lbl = btnState.textFrames.add({
            geometricBounds: [btnBounds[0] + 22, btnBounds[1] + 12, btnBounds[2] - 12, btnBounds[3] - 12],
            contents: btnLabel
        });
        lbl.parentStory.pointSize = 20;
        lbl.parentStory.fillColor = cWhite;
        lbl.parentStory.justification = Justification.CENTER_ALIGN;
        try {
            lbl.parentStory.appliedFont = app.fonts.itemByName("Consolas\tBold");
        } catch (e) {}

        // Wire Button Click -> Cycle MSO State
        try {
            var behavior = btn.gotoNextStateBehaviors.add();
            behavior.associatedMultiStateObject = mso;
            behavior.loopsBackToNextOrPrevious = true;
            behavior.behaviorEvent = BehaviorEvents.MOUSE_UP;
        } catch (e) {}

        return mso;
    }

    // 4. CONFIGURE A-MASTER TELEMETRY CHASSIS
    var master = doc.masterSpreads[0];
    for (var m = 0; m < master.pages.length; m++) {
        var mp = master.pages[m];
        makeSharpRect(mp, [0, 0, 1920, 1080], cObsidian, null, 0);
        makeSharpRect(mp, [32, 32, 1888, 1048], null, cGunmetal, 2);
        makeSharpRect(mp, [32, 32, 92, 1048], cPanelAlt, cGunmetal, 1.5);
        addText(mp, [48, 48, 84, 880], "STEPPED-VOXEL ORE UI x XBOX SERIES X|S x SWOOZ // SYSTEM LOOKBOOK", 16, cEmerald, true);
        addText(mp, [1844, 48, 1880, 1032], "CHiBi~ZONE // REALMS COMMAND CENTER // 1000G EDITION", 15, cMuted, false, Justification.RIGHT_ALIGN);
    }

    // =========================================================================
    // PAGE 01: COVER — ULTIMATE BACKPACKER (5/5) MASTER EDITION
    // =========================================================================
    var p1 = doc.pages[0];
    addText(p1, [120, 56, 170, 1024], "FIRST-PARTY VISUAL & TELEMETRY LOOKBOOK", 22, cGold, true);
    addText(p1, [175, 56, 330, 1024], "ULTIMATE BACKPACKER\nSYSTEM ARCHITECTURE", 54, cWhite, true);
    addText(p1, [340, 56, 430, 1024], "Unified Mojang Ore UI, Xbox Series X|S Rare Achievement Toast Chassis, and SWOOZ 1000G Progression Pipeline across Web & Minecraft Bedrock.", 22, cMuted, false);

    // Hero Grand Master 5/5 Crest (#3)
    placeAsset(p1, assetDir + "ach_grand_master_banner_5of5@2x.png", [460, 56, 720, 1024], cGold);

    // Hero Diamond Emblem (#2) + Spec Matrix
    placeAsset(p1, svgDir + "ach-diamond-emblem-unlock.svg", [760, 56, 1040, 336], cEmerald);
    makeSharpRect(p1, [760, 360, 1040, 1024], cPanel, cGunmetal, 2);
    addText(p1, [780, 380, 1020, 1004],
        "PRODUCTION SPEC MATRIX:\n" +
        "• TOTAL QUOTA: 9,472 ITEMS (148 STACKS x 64)\n" +
        "• GAMERSCORE POOL: 1,000G ACROSS 5 CONTAINER TIERS\n" +
        "• UI GEOMETRY: 0PX SHARP BEVELS / CRISP PIXEL GRID\n" +
        "• DUAL TARGET: WEB COMMAND CENTER + BEDROCK JSON UI",
        19, cWhite, false
    );

    // Footer Cover Callout
    makeSharpRect(p1, [1080, 56, 1780, 1024], cPanelAlt, cEmerald, 2);
    addText(p1, [1110, 80, 1750, 1000],
        "INTERACTIVE EBOOK CONTROLS:\n\n" +
        "1. Tap toggle buttons on Pages 3, 4, 7, and 8 to switch live states.\n" +
        "2. View in portrait on mobile or rotate to dual-pane spread on foldables.\n" +
        "3. All 12 custom SVG/PNG assets are embedded at 2x Retina resolution.",
        22, cEmerald, false
    );

    // =========================================================================
    // PAGE 02: GROUP A — XBOX RARE ACHIEVEMENT TOAST & DIAMOND SOCKET
    // =========================================================================
    var p2 = doc.pages[1];
    addText(p2, [120, 56, 170, 1024], "GROUP A // NOTIFICATION BANNERS & TOAST CHASSIS", 22, cEmerald, true);
    addText(p2, [175, 56, 255, 1024], "ASSET #1 & #2: RARE TOAST FRAME", 44, cWhite, true);

    placeAsset(p2, assetDir + "ach_banner_xbox_rare_frame@2x.png", [280, 56, 510, 1024], cEmerald);
    placeAsset(p2, svgDir + "ach-diamond-emblem-unlock.svg", [540, 56, 820, 336], cEmerald);

    makeSharpRect(p2, [540, 360, 820, 1024], cPanel, cGunmetal, 2);
    addText(p2, [560, 380, 800, 1004],
        "SOCKET & NINE-SLICE TELEMETRY:\n" +
        "• FRAME VIEWBOX: 640 x 128 PX (NINE-SLICE [120,32,16,16])\n" +
        "• SOCKET CENTER: X=64, Y=75 (72 x 72 INNER CLEARANCE)\n" +
        "• FLIPBOOK STRIP: 8 FRAMES @ 45 DEG ROTATION (12 FPS)\n" +
        "• HUD INTERCEPT: SWOOZ_ACH| PREFIX IN HUD_SCREEN.JSON",
        19, cWhite, false
    );

    makeSharpRect(p2, [850, 56, 1780, 1024], cPanelAlt, cGunmetal, 2);
    addText(p2, [880, 80, 1750, 1000],
        "ARCHITECTURAL BREAKDOWN:\n\n" +
        "Replaces generic CSS boxes and vanilla Minecraft title text with a dual-beveled dark obsidian (#0B0E11) and Xbox Emerald (#107C10 / #2ECC71) hardware frame.\n\n" +
        "In Minecraft Bedrock, ui/swooz_achievements.json listens to #hud_title_text_string. Whenever a Behavior Pack script fires 'SWOOZ_ACH|T1|...', raw vanilla text is hidden and this custom toast slides onto the HUD with the spinning diamond emblem locked into the left socket.",
        22, cMuted, false
    );

    // =========================================================================
    // PAGE 03: GROUP B — SEGMENTED ORE-UI PROGRESS BARS (27 vs 54 SLOTS)
    // =========================================================================
    var p3 = doc.pages[2];
    addText(p3, [120, 56, 170, 1024], "GROUP B // SEGMENTED CONTAINER QUOTA METERS", 22, cEmerald, true);
    addText(p3, [175, 56, 255, 1024], "ASSET #4 & #5: 27 & 54-SLOT BARS", 44, cWhite, true);

    placeAsset(p3, assetDir + "ach_progressbar_frame_27slot@2x.png", [280, 56, 440, 1024], cEmerald);
    placeAsset(p3, assetDir + "ach_progressbar_frame_54slot@2x.png", [465, 56, 680, 1024], cEmerald);

    // Interactive MSO Toggle between 27-Slot and 54-Slot Meters
    createInteractiveToggle(
        p3,
        "Progress_Bar_Mode_MSO",
        [
            { name: "Single_27", file: assetDir + "ach_progressbar_frame_27slot@2x.png", stroke: cEmerald },
            { name: "Double_54", file: assetDir + "ach_progressbar_frame_54slot@2x.png", stroke: cGold }
        ],
        [710, 56, 970, 1024],
        [990, 56, 1070, 1024],
        "[ TAP TO TOGGLE: 27-SLOT SINGLE <-> 54-SLOT DOUBLE CHEST ]",
        cDarkGreen
    );

    makeSharpRect(p3, [1100, 56, 1780, 1024], cPanelAlt, cGunmetal, 2);
    addText(p3, [1130, 80, 1750, 1000],
        "1:1 STACK-TO-CELL HARDWARE MAPPING:\n\n" +
        "• 27-SLOT METER (580 x 52 PX): Engineered on an exact 20px horizontal pitch. Every lit emerald cell corresponds 1:1 with one 64x stack (1,728 total items) for Barrels, Ender Chests, and Shulker Boxes.\n\n" +
        "• 54-SLOT DUAL-CHANNEL METER (580 x 76 PX): Splits Level 2 Double Chests (3,456 items) into Channel A (Slots 01-27, Upper Chest) and Channel B (Slots 28-54, Lower Chest) separated by a brushed metallic rail.",
        22, cMuted, false
    );

    // =========================================================================
    // PAGE 04: GROUP B — LIVE REDSTONE COMPARATOR GAUGE (00 / 15)
    // =========================================================================
    var p4 = doc.pages[3];
    addText(p4, [120, 56, 170, 1024], "GROUP B // ANALOG SIGNAL TELEMETRY", 22, cCrimson, true);
    addText(p4, [175, 56, 255, 1024], "ASSET #6: REDSTONE COMPARATOR", 44, cWhite, true);

    placeAsset(p4, assetDir + "ach_redstone_comparator_gauge@2x.png", [280, 56, 460, 1024], cCrimson);

    makeSharpRect(p4, [490, 56, 860, 1024], cPanel, cCrimson, 2);
    addText(p4, [520, 80, 830, 1000],
        "BEDROCK & JAVA ANALOG SIGNAL FORMULA:\n\n" +
        "Signal = (items == 0) ? 0 : 1 + floor((items / maxItems) * 14)\n\n" +
        "• POWER 00: Container completely empty (all 15 lamps dark).\n" +
        "• POWER 01-14: Stepped Crimson Redstone intensity ramp.\n" +
        "• POWER 15: Peak Emerald Overdrive (#2ECC71) at 100% capacity.",
        21, cWhite, false
    );

    makeSharpRect(p4, [890, 56, 1780, 1024], cPanelAlt, cGunmetal, 2);
    addText(p4, [920, 80, 1750, 1000],
        "CONTAINER INSPECTOR INTEGRATION:\n\n" +
        "Inside the web companion's Container Inspector, the Redstone Comparator gauge sits directly beneath the 27/54-slot progress track on a matched 580px chassis width.\n\n" +
        "As players deposit stacks in-game, @minecraft/server computes the exact comparator signal level and updates both the digital readout (00-15) and the 15 individual signal lamps in real time.",
        22, cMuted, false
    );

    // =========================================================================
    // PAGE 05: GROUP C — HEXAGONAL TIER MEDALLIONS (TIERS I, II & III)
    // =========================================================================
    var p5 = doc.pages[4];
    addText(p5, [120, 56, 170, 1024], "GROUP C // HEXAGONAL ACHIEVEMENT MEDALLIONS (PART 1)", 22, cEmerald, true);
    addText(p5, [175, 56, 255, 1024], "TIERS I - III: +600G SUBTOTAL", 44, cWhite, true);

    // Tier I Card
    placeAsset(p5, assetDir + "ach_medal_tier1_barrel@2x.png", [290, 56, 610, 376], cGold);
    makeSharpRect(p5, [290, 400, 610, 1024], cPanel, cGunmetal, 2);
    addText(p5, [315, 425, 585, 1000],
        "LEVEL 1 // BARREL VAULT (+150G)\n" +
        "• CONTAINER: 27-Slot Oak Barrel (1,728 Items)\n" +
        "• TRIM: Bronze-Copper & Xbox Emerald Hex Frame\n" +
        "• UNLOCK TRIGGER: 27/27 Full 64x Stacks Verified",
        20, cWhite, false
    );

    // Tier II Card
    placeAsset(p5, assetDir + "ach_medal_tier2_doublechest@2x.png", [650, 56, 970, 376], cWhite);
    makeSharpRect(p5, [650, 400, 970, 1024], cPanel, cGunmetal, 2);
    addText(p5, [675, 425, 945, 1000],
        "LEVEL 2 // DOUBLE CHEST DEPOT (+250G)\n" +
        "• CONTAINER: 54-Slot Double Chest (3,456 Items)\n" +
        "• TRIM: Brushed Platinum-Silver Hex Frame\n" +
        "• UNLOCK TRIGGER: 54/54 Dual-Channel Quota Synced",
        20, cWhite, false
    );

    // Tier III Card
    placeAsset(p5, assetDir + "ach_medal_tier3_ender@2x.png", [1010, 56, 1330, 376], cEmerald);
    makeSharpRect(p5, [1010, 400, 1330, 1024], cPanel, cGunmetal, 2);
    addText(p5, [1035, 425, 1305, 1000],
        "LEVEL 3 // ENDER CHEST NEXUS (+200G)\n" +
        "• CONTAINER: 27-Slot Void Ender Chest (1,728 Items)\n" +
        "• TRIM: Arcane Ender-Teal & Obsidian Hex Frame\n" +
        "• UNLOCK TRIGGER: Cross-Dimension Cloud Inventory Full",
        20, cWhite, false
    );

    makeSharpRect(p5, [1370, 56, 1780, 1024], cPanelAlt, cGunmetal, 2);
    addText(p5, [1400, 80, 1750, 1000],
        "UNIFIED 128 x 128 HEXAGONAL SILHOUETTE:\n\n" +
        "All five tier medallions share identical outer polygon vertices (points='64,4 118,35 118,93 64,124 10,93 10,35') so Bedrock's UI engine can swap textures dynamically in the right-hand toast slot without layout shifts.",
        21, cMuted, false
    );

    // =========================================================================
    // PAGE 06: GROUP C — HEXAGONAL TIER MEDALLIONS (TIERS IV & V)
    // =========================================================================
    var p6 = doc.pages[5];
    addText(p6, [120, 56, 170, 1024], "GROUP C // HEXAGONAL ACHIEVEMENT MEDALLIONS (PART 2)", 22, cEmerald, true);
    addText(p6, [175, 56, 255, 1024], "TIERS IV - V: +400G COMPLETION", 44, cWhite, true);

    // Tier IV Card
    placeAsset(p6, assetDir + "ach_medal_tier4_shulker@2x.png", [290, 56, 650, 416], cEmerald);
    makeSharpRect(p6, [290, 440, 650, 1024], cPanel, cGunmetal, 2);
    addText(p6, [320, 465, 620, 1000],
        "LEVEL 4 // SHULKER EXPEDITION (+200G)\n" +
        "• CONTAINER: 27-Slot Portable Shulker Box (1,728 Items)\n" +
        "• ARTWORK: Levitating Purpur Shell + Emerald Core\n" +
        "• UNLOCK TRIGGER: Portable Expedition Box Full",
        20, cWhite, false
    );

    // Tier V Card
    placeAsset(p6, assetDir + "ach_medal_tier5_hopper@2x.png", [690, 56, 1050, 416], cCrimson);
    makeSharpRect(p6, [690, 440, 1050, 1024], cPanel, cGunmetal, 2);
    addText(p6, [720, 465, 1020, 1000],
        "LEVEL 5 // HOPPER LOGISTICS PIPELINE (+200G)\n" +
        "• CONTAINER: 13-Stack Hopper Pipeline (832 Items)\n" +
        "• ARTWORK: Dark-Iron Funnel + Redstone Bus Pulses\n" +
        "• UNLOCK TRIGGER: Final Automation Tier Verified",
        20, cWhite, false
    );

    // 1000G Gamerscore Summary Bar
    makeSharpRect(p6, [1090, 56, 1780, 1024], cPanelAlt, cGold, 2);
    addText(p6, [1120, 80, 1750, 1000],
        "1,000G CUMULATIVE GAMERSCORE BREAKDOWN:\n\n" +
        "• LEVEL 1 (BARREL VAULT): 1,728 ITEMS  ->  +150G\n" +
        "• LEVEL 2 (DOUBLE CHEST): 3,456 ITEMS  ->  +250G\n" +
        "• LEVEL 3 (ENDER CHEST):  1,728 ITEMS  ->  +200G\n" +
        "• LEVEL 4 (SHULKER BOX):  1,728 ITEMS  ->  +200G\n" +
        "• LEVEL 5 (HOPPER LINE):    832 ITEMS  ->  +200G\n" +
        "----------------------------------------------\n" +
        "TOTAL MASTER QUOTA:       9,472 ITEMS  = 1,000G MAX",
        22, cGold, true
    );

    // =========================================================================
    // PAGE 07: GROUP D — CHARACTER RATION OATH SEAL (LOCKED VS BROKEN)
    // =========================================================================
    var p7 = doc.pages[6];
    addText(p7, [120, 56, 170, 1024], "GROUP D // CHARACTER RATION OATH SECURITY", 22, cCrimson, true);
    addText(p7, [175, 56, 255, 1024], "ASSET #10: OATH LOCK & UNSEAL", 44, cWhite, true);

    // Side-by-Side Comparison
    placeAsset(p7, assetDir + "ach_oath_wax_seal_locked@2x.png", [280, 56, 660, 516], cCrimson);
    placeAsset(p7, assetDir + "ach_oath_wax_seal_broken@2x.png", [280, 564, 660, 1024], cEmerald);

    // Interactive Oath State Trigger MSO
    createInteractiveToggle(
        p7,
        "Character_Ration_Oath_MSO",
        [
            { name: "Oath_Locked", file: assetDir + "ach_oath_wax_seal_locked@2x.png", stroke: cCrimson },
            { name: "Oath_Broken", file: assetDir + "ach_oath_wax_seal_broken@2x.png", stroke: cGold }
        ],
        [690, 290, 1180, 790],
        [1200, 56, 1280, 1024],
        "[ TAP TO SIMULATE 9,472 / 9,472 ITEMS: BREAK RATION OATH ]",
        cDarkGreen
    );

    makeSharpRect(p7, [1310, 56, 1780, 1024], cPanelAlt, cGunmetal, 2);
    addText(p7, [1340, 80, 1750, 1000],
        "OATH LOCK STATE MACHINE:\n\n" +
        "While Tiers I-V remain incomplete (< 5/5), the Character Ration Oath Seal renders in Crimson-Obsidian locked state with intact restraint chains.\n\n" +
        "The moment the 5th tier unlocks (9,472 total items verified), the seal fractures into Emerald & Championship Gold, unlocking the Ultimate Backpacker 5/5 crest.",
        22, cMuted, false
    );

    // =========================================================================
    // PAGE 08: FULL-STACK WEB APP & BEDROCK INTEGRATION EXPLANATION
    // =========================================================================
    var p8 = doc.pages[7];
    addText(p8, [120, 56, 170, 1024], "SYSTEM ARCHITECTURE // FULL-STACK PIPELINE", 22, cGold, true);
    addText(p8, [175, 56, 255, 1024], "WEB APP x BEDROCK SYNC", 44, cWhite, true);

    makeSharpRect(p8, [280, 56, 740, 1024], cPanel, cEmerald, 2);
    addText(p8, [305, 80, 715, 1000],
        "1. WEB COMPANION (STEPPED-VOXEL ORE UI x SWOOZ):\n" +
        "• Live Production App: https://chibi-zone-realm-board.vercel.app\n" +
        "• Renders live 27 & 54-slot SVG hardware meters matching our 20px pitch.\n" +
        "• Automatically swaps Asset #1+#2 for Asset #3 (Grand Master 5/5) and Asset #10A for #10B when completedTiers === 5.\n\n" +
        "2. BEDROCK RESOURCE PACK (JSON UI + FLIPBOOK):\n" +
        "• _ui_defs.json mounts ui/swooz_achievements.json onto hud_screen.json.\n" +
        "• Uses nine-slice metadata [120, 32, 16, 16] so the toast frame stretches cleanly across mobile, console, and 4K displays.",
        20, cWhite, false
    );

    makeSharpRect(p8, [770, 56, 1250, 1024], cPanel, cGold, 2);
    addText(p8, [795, 80, 1225, 1000],
        "3. BEDROCK BEHAVIOR PACK (@MINECRAFT/SERVER v3.0):\n" +
        "• Real-time container scanner audits Barrels, Double Chests, Ender Chests, Shulker Boxes, and Hoppers every 20 ticks.\n" +
        "• Persists player progress via Dynamic Properties (cz_backpack_v5) + World-Level Realm Ledger (cz_world_ledger_v5) for offline solo runs.\n" +
        "• Fires player.onScreenDisplay.setTitle('SWOOZ_ACH|...') to trigger in-game HUD banners and syncs live telemetry.",
        20, cWhite, false
    );

    // Final Sign-Off Banner
    placeAsset(p8, assetDir + "ach_grand_master_banner_5of5@2x.png", [1290, 56, 1550, 1024], cGold);
    makeSharpRect(p8, [1580, 56, 1780, 1024], cPanelAlt, cGunmetal, 2);
    addText(p8, [1605, 80, 1755, 1000],
        "END OF SPECIFICATION // ALL 12 CUSTOM ASSETS VERIFIED & DEPLOYED.\n" +
        "BUILT FOR STEPPED-VOXEL ORE UI x XBOX SERIES X|S x SWOOZ REALMS COMMAND CENTER.",
        20, cEmerald, true
    );

    // 5. SAVE .INDD & EXPORT INTERACTIVE EPUB 3 (FIXED LAYOUT)
    var inddFile = new File(rootPath + "/SWOOZ_OreUI_Lookbook.indd");
    doc.save(inddFile);

    var epubFile = new File(rootPath + "/SWOOZ_OreUI_Lookbook_Mobile.epub");
    try {
        doc.epubFixedLayoutExportPreferences.epubCover = EpubCover.FIRST_PAGE;
        doc.epubFixedLayoutExportPreferences.epubSpreadControlOptions = SpreadControlOptions.BASED_ON_DOC;
        doc.exportFile(ExportFormat.EPUB_FIXED_LAYOUT, epubFile, false);
    } catch (e1) {
        try {
            with (doc.epubExportPreferences) {
                version = EpubVersion.EPUB3;
                epubCover = EpubCover.FIRST_PAGE;
                preserveLayoutAppearence = true;
                spreadControl = SpreadControlOptions.BASED_ON_DOCUMENT_SETUP;
            }
            doc.exportFile(ExportFormat.EPUB, epubFile, false);
        } catch (e2) {}
    }

    app.scriptPreferences.userInteractionLevel = oldInteraction;
})();
