import z from "zod";

export const userSchema = z.object({
    id: z.number().optional(),

    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    maidenName: z.string().optional(),

    age: z.coerce.number().int().gte(0),
    gender: z.string(),

    email: z.email("Invalid email"),
    phone: z.string(),

    username: z.string().min(1, "Username is required"),
    password: z.string().min(1, "Password is required"),

    birthDate: z.string(),

    image: z.url("Invalid image URL"),

    bloodGroup: z.string(),

    height: z.coerce.number(),
    weight: z.coerce.number(),

    eyeColor: z.string(),

    hair: z.object({
        color: z.string(),
        type: z.string(),
    }),

    ip: z.string(),

    address: z.object({
        address: z.string(),
        city: z.string(),
        state: z.string(),
        stateCode: z.string(),
        postalCode: z.string(),
        coordinates: z.object({
            lat: z.number(),
            lng: z.number(),
        }),
        country: z.string(),
    }),

    macAddress: z.string(),

    university: z.string(),

    bank: z.object({
        cardExpire: z.string(),
        cardNumber: z.string(),
        cardType: z.string(),
        currency: z.string(),
        iban: z.string(),
    }),

    company: z.object({
        department: z.string(),
        name: z.string(),
        title: z.string(),

        address: z.object({
            address: z.string(),
            city: z.string(),
            state: z.string(),
            stateCode: z.string(),
            postalCode: z.string(),
            coordinates: z.object({
                lat: z.number(),
                lng: z.number(),
            }),
            country: z.string(),
        }),
    }),

    ein: z.string(),
    ssn: z.string(),

    userAgent: z.string(),

    crypto: z.object({
        coin: z.string(),
        wallet: z.string(),
        network: z.string(),
    }),

    role: z.string(),
});

export type User = z.infer<typeof userSchema>;
