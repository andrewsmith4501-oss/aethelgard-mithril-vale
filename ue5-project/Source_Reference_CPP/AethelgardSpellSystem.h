#pragma once

#include "CoreMinimal.h"
#include "AethelgardSpellSystem.generated.h"

UENUM(BlueprintType)
enum class EAethelgardSpellSchool : uint8
{
	EvocationFire  UMETA(DisplayName = "Flame of Anor (Evocation)"),
	FrostCaradhras UMETA(DisplayName = "Breath of Caradhras (Frost)"),
	EldritchForce  UMETA(DisplayName = "Eldritch Surge (Warlock Force)"),
	Restoration    UMETA(DisplayName = "Valar's Grace (Restoration)")
};

USTRUCT(BlueprintType)
struct FAethelgardSpellDef
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite) FText SpellName;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) EAethelgardSpellSchool School = EAethelgardSpellSchool::EvocationFire;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float MagickaCost = 18.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float BaseMagnitude = 34.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) float CooldownSeconds = 0.55f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite) TSubclassOf<AActor> ProjectileClass;
};
