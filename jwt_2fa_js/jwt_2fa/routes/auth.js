//認証用
const router = require("express").Router();
const { body, validationResult } = require('express-validator');
const { User } = require("../db/User");
const bcrypt = require("bcrypt");
const JWT = require("jsonwebtoken");
const { authenticator } = require("otplib");
const qrcode = require("qrcode");

router.get("/", (req, res) =>{
    res.send("Hello Authjs");
});

//ユーザー新規登録用のAPI
router.post("/register",
    //(2)バリデーションチェック
    body("email").isEmail(),
    body("password").isLength({ min: 6 }),
    async (req, res) => {
        const email = req.body.email;
        const password = req.body.password;

        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }
        //(3):DBにユーザーが存在しているか確認
        const user = User.find((user) => user.email === email);
        if (user) {
            return res.status(400).json([
                {
                    message: "すでにそのユーザーが存在しています。",
                },
            ]);
        }
        //4. パスワードの暗号化
        let hashedPassword = await bcrypt.hash(password, 10);
        // console.log(hashedPassword);
        
        //5:DBへ保存
        User.push({
            email,
            password: hashedPassword,
        });

        //6: クライアントへのJWTの発行
        const token = await JWT.sign(
            {
            email,
            },
            "SECRET_KEY", //本来は別のところに見られないように隠しておく
            {
                expiresIn: "24h",
            }
        );
        return res.json({
            token: token,
        });
    }
);
//ログイン用のAPI
router.post("/login", async (req, res) => {
    const { email, password } = req.body;
    
    const user = User.find((user) => user.email === email);
    if(!user) {
        return res.status(400).json([
            {
                message: "そのユーザーは存在しません。",
            },
        ]);
    }
    //パスワードの複合、照合
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
        return res.status(400).json([
            {
                message: "パスワードが異なります。",
            },
        ]);
    }
    if (user.twoFA && user.twoFA.enabled) {
        return res.json({
            message: "2FAコードを入力してください",
            twoFARequired: true
        })
    }
    const token = await JWT.sign(
        {
            email,
        },
        "SECRET_KEY", //本来は別のところに見られないように隠しておく
        {
            expiresIn: "24h",
        }
    );
    return res.json({
        token: token,
    });
});

router.post("/login/2fa", (req, res) => {
    const { email, token } = req.body;

    const user = User.find((u) => u.email === email);
    if (!user) {
        return res.status(404).json({ 
            message: "ユーザーが見つかりません"
        });
    }
    if(!user.twoFA || !user.twoFA.secret) {
        return res.status(400).json({
            message: "2FAが認定されていません"
        });
    }
    const isValid = authenticator.verify({
        token,
        secret: user.twoFA.secret
    });

    if (!isValid) {
        return res.status(400).json({
            message: "コードが無効です"
        });
    }
    const jwtToken = JWT.sign({ 
            email,
        },
        "SECRET_KEY", //本来は別のところに見られないように隠しておく
        {
            expiresIn: "24h",
        });
    return res.json({
        token: jwtToken
    });
});


// DBのユーザーを確認するAPI
router.get("/allUsers", (req, res) => {
    return res.json(User);
});

router.post("/2fa/setup", async(req, res) => {
    const { email } = req.body;
    
    const user = User.find((u) => u.email === email);
    if (!user) {
        return res.status(404).json({ message: "ユーザーが見つかりません"});
    }
    const secret = authenticator.generateSecret();
    user.twoFA = {
        enabled: false,
        secret,
    };
    const otpauth = authenticator.keyuri(email, "MyApp", secret);
    try{
        const qrCodeImageUrl = await qrcode.toDataURL(otpauth);
        return res.json({
            secret,
            otpauth_url: otpauth,
            qrCodeImageUrl,
        });
    }catch (err) {
        console.log(err);
        return res.status(500).json({ message: "QRコードの生成に失敗しました" });
    }
});

router.post("/2fa/verify", (req, res) => {
    const { email, token } = req.body;

    const user = User.find((u) => u.email == email);
    if (!user) {
        return res.status(404).json({ message: "ユーザーが見つかりません" }); 
    }
    if (!user.twoFA || !user.twoFA.secret) {
        return res.status(400).json({ message: "2FAが設定されていません "});
    }
    const isValid = authenticator.verify({
        token,
        secret: user.twoFA.secret
    });
    if(!isValid) {
        return res.status(400).json({ message: "コードが無効です" });
    }
    user.twoFA.enabled = true;
    return res.json({ message: "2FAが有効化されました" });
});






module.exports = router;