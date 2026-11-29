import { describe, it } from "node:test";
import assert from "node:assert";
import { registerSchema, loginSchema } from "../src/validators/auth.validator";
import { createSimulationSchema } from "../src/validators/simulation.validator";
import { generateScenariosRequestSchema } from "../src/validators/ai.validator";
import { createDecisionSchema } from "../src/validators/decision.validator";
import { extractJsonFromLLMResponse, normalizeScenarioPayload } from "../src/services/ai/ai.service";

describe("Validation Schemas", () => {
    describe("Auth Validator", () => {
        it("should accept valid registration input", () => {
            const valid = {
                name: "John Doe",
                email: "John.Doe@example.com",
                password: "password123",
            };
            const result = registerSchema.safeParse(valid);
            assert.strictEqual(result.success, true);
            if (result.success) {
                assert.strictEqual(result.data.email, "john.doe@example.com"); // lowercase
            }
        });

        it("should reject invalid email", () => {
            const invalid = {
                name: "John",
                email: "not-an-email",
                password: "password123",
            };
            const result = registerSchema.safeParse(invalid);
            assert.strictEqual(result.success, false);
        });

        it("should reject short password", () => {
            const invalid = {
                name: "John",
                email: "john@example.com",
                password: "123",
            };
            const result = registerSchema.safeParse(invalid);
            assert.strictEqual(result.success, false);
        });
    });

    describe("Simulation Validator", () => {
        it("should validate simulation payload", () => {
            const valid = {
                title: "Career Pivot",
                category: "Career",
                goal: "Transition to AI Engineering",
                status: "active",
                nodes: [
                    {
                        nodeId: "node-1",
                        type: "start",
                        title: "Current Role",
                        position: { x: 0, y: 0 },
                    },
                ],
                edges: [],
            };
            const result = createSimulationSchema.safeParse(valid);
            assert.strictEqual(result.success, true);
        });
    });

    describe("AI Request Validator", () => {
        it("should validate scenario generation request", () => {
            const valid = {
                decisionTitle: "Buy vs Rent House",
                category: "Finance",
                goal: "Maximize long-term wealth and stability",
                budget: 500000,
            };
            const result = generateScenariosRequestSchema.safeParse(valid);
            assert.strictEqual(result.success, true);
        });
    });

    describe("Decision Validator", () => {
        it("should validate decision payload", () => {
            const valid = {
                title: "Choose Master's Program",
                category: "Education",
                goal: "Get into top ML graduate school",
                factors: [
                    {
                        name: "Tuition Cost",
                        importance: "high",
                    },
                ],
                options: [
                    {
                        name: "University A",
                        pros: ["Top faculty"],
                        cons: ["Expensive"],
                    },
                ],
            };
            const result = createDecisionSchema.safeParse(valid);
            assert.strictEqual(result.success, true);
        });
    });

    describe("AI JSON Sanitization & Normalization", () => {
        it("should extract JSON wrapped in markdown fences and conversational text", () => {
            const raw = `Here is your generated JSON:\n\`\`\`json\n{"scenarios":[{"name":"Fast Track","description":"Test","type":"optimistic","riskLevel":"low","steps":[],"outcomes":[]}]}\n\`\`\`\nHope this helps!`;
            const parsed = extractJsonFromLLMResponse(raw) as { scenarios: unknown[] };
            assert.ok(Array.isArray(parsed.scenarios));
            assert.strictEqual(parsed.scenarios.length, 1);
        });

        it("should normalize keyed scenario objects, missing stepNumber, and null optional fields", () => {
            const raw = {
                optimistic: {
                    title: "Best Case",
                    description: "Fast progress",
                    steps: [{ title: "Step A", timeframe: null, whatToDo: ["Read docs", "Build app"] }],
                    outcomes: ["Job offer"],
                },
                realistic: {
                    name: "Steady Case",
                    description: "Balanced progress",
                    steps: ["Complete fundamentals"],
                    outcomes: [{ title: "Solid role", description: "Achieved in 6 months", probability: "80%" }],
                },
                conservative: {
                    name: "Safe Case",
                    description: "Low risk",
                    steps: [],
                    outcomes: [],
                },
            };

            const normalized = normalizeScenarioPayload(raw) as { scenarios: Array<Record<string, unknown>> };
            assert.strictEqual(normalized.scenarios.length, 3);
            assert.strictEqual(normalized.scenarios[0].name, "Best Case");
            assert.strictEqual(normalized.scenarios[0].type, "optimistic");
            assert.strictEqual(normalized.scenarios[2].type, "pessimistic");
            const firstStep = (normalized.scenarios[0].steps as Array<Record<string, unknown>>)[0];
            assert.strictEqual(firstStep.stepNumber, 1);
            assert.strictEqual(firstStep.timeframe, undefined);
            assert.strictEqual(firstStep.whatToDo, "Read docs; Build app");
        });
    });
});

