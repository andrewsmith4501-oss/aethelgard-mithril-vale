#include "AethelgardCharacter.h"
#include "Camera/CameraComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"

AAethelgardCharacter::AAethelgardCharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	FirstPersonCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FirstPersonCamera"));
	FirstPersonCamera->SetupAttachment(GetRootComponent());
	FirstPersonCamera->SetRelativeLocation(FVector(0.f, 0.f, 68.f));
	FirstPersonCamera->bUsePawnControlRotation = true;

	FirstPersonArms = CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("FirstPersonArms"));
	FirstPersonArms->SetupAttachment(FirstPersonCamera);
	FirstPersonArms->SetOnlyOwnerSee(true);
	FirstPersonArms->bCastDynamicShadow = false;
	FirstPersonArms->CastShadow = false;
}

void AAethelgardCharacter::BeginPlay()
{
	Super::BeginPlay();
}

void AAethelgardCharacter::Tick(float DeltaTime)
{
	Super::Tick(DeltaTime);

	if (bIsBlocking)
	{
		BlockElapsed += DeltaTime;
	}
	if (ShoutCooldownRemaining > 0.f)
	{
		ShoutCooldownRemaining = FMath::Max(0.f, ShoutCooldownRemaining - DeltaTime);
	}

	// Passive vitals regeneration scaled by D&D Ability Scores
	const float MpRegen = 8.5f + AbilityScores.Intelligence * 0.35f;
	Magicka = FMath::Min(MaxMagicka, Magicka + MpRegen * DeltaTime);
	if (!bIsBlocking)
	{
		Stamina = FMath::Min(MaxStamina, Stamina + 15.5f * DeltaTime);
	}
	Health = FMath::Min(MaxHealth, Health + 1.2f * DeltaTime);
}

void AAethelgardCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
}

void AAethelgardCharacter::PerformSwordAttack(bool bHeavyPowerAttack)
{
	if (bIsBlocking) return;

	const float StaminaCost = bHeavyPowerAttack ? 24.f : 9.f;
	if (bHeavyPowerAttack && Stamina < 18.f) bHeavyPowerAttack = false;
	Stamina = FMath::Max(0.f, Stamina - StaminaCost);

	MeleeComboIndex = (MeleeComboIndex + 1) % 3;

	const FVector Start = FirstPersonCamera->GetComponentLocation();
	const FVector Forward = FirstPersonCamera->GetForwardVector();
	const float Reach = bHeavyPowerAttack ? 380.f : 310.f; // cm
	const FVector End = Start + Forward * Reach;

	FCollisionShape SweepSphere = FCollisionShape::MakeSphere(55.f);
	FCollisionQueryParams Params;
	Params.AddIgnoredActor(this);

	TArray<FHitResult> Hits;
	if (GetWorld()->SweepMultiByChannel(Hits, Start, End, FQuat::Identity, ECC_Pawn, SweepSphere, Params))
	{
		TSet<AActor*> DamagedActors;
		for (const FHitResult& Hit : Hits)
		{
			AActor* Target = Hit.GetActor();
			if (!Target || DamagedActors.Contains(Target)) continue;
			DamagedActors.Add(Target);

			// D&D d20 critical hit roll + Strength modifier
			const int32 Roll = FMath::RandRange(1, 20);
			const bool bCritical = (Roll == 20);
			const float BaseDamage = (bHeavyPowerAttack ? 38.f : 22.f) + AbilityScores.GetModifier(AbilityScores.Strength) * 3.0f;
			const float FinalDamage = BaseDamage * (bCritical ? 1.75f : 1.0f);

			UGameplayStatics::ApplyPointDamage(Target, FinalDamage, Forward, Hit, GetController(), this, UDamageType::StaticClass());
		}
	}
}

void AAethelgardCharacter::CastEquippedSpell()
{
	if (!GrimoireSpells.IsValidIndex(EquippedSpellIndex)) return;
	const FAethelgardSpellDef& Spell = GrimoireSpells[EquippedSpellIndex];
	if (Magicka < Spell.MagickaCost) return;

	Magicka -= Spell.MagickaCost;
	const float PowerScale = 1.0f + FMath::Max(0, AbilityScores.GetModifier(AbilityScores.Intelligence)) * 0.08f;

	if (Spell.School == EAethelgardSpellSchool::Restoration)
	{
		Health = FMath::Min(MaxHealth, Health + Spell.BaseMagnitude * PowerScale);
		return;
	}

	// Hook: Spawn Niagara-backed Spell Projectile Blueprint from Left Hand socket
	if (Spell.ProjectileClass)
	{
		const FVector MuzzleLoc = FirstPersonCamera->GetComponentLocation() + FirstPersonCamera->GetForwardVector() * 85.f - FirstPersonCamera->GetRightVector() * 25.f;
		const FRotator AimRot = FirstPersonCamera->GetComponentRotation();
		FActorSpawnParameters SpawnParams;
		SpawnParams.Owner = this;
		SpawnParams.Instigator = this;
		GetWorld()->SpawnActor<AActor>(Spell.ProjectileClass, MuzzleLoc, AimRot, SpawnParams);
	}
}

void AAethelgardCharacter::TriggerDragonShout()
{
	if (ShoutCooldownRemaining > 0.f) return;
	ShoutCooldownRemaining = ShoutCooldownDuration;

	const FVector Origin = FirstPersonCamera->GetComponentLocation();
	const FVector Forward = FirstPersonCamera->GetForwardVector();
	const float ConeRange = 1800.f; // 18 meters

	TArray<FOverlapResult> Overlaps;
	FCollisionQueryParams Params;
	Params.AddIgnoredActor(this);
	if (GetWorld()->OverlapMultiByChannel(Overlaps, Origin, FQuat::Identity, ECC_Pawn, FCollisionShape::MakeSphere(ConeRange), Params))
	{
		for (const FOverlapResult& Ov : Overlaps)
		{
			ACharacter* EnemyChar = Cast<ACharacter>(Ov.GetActor());
			if (!EnemyChar) continue;
			const FVector ToEnemy = (EnemyChar->GetActorLocation() - Origin).GetSafeNormal();
			if (FVector::DotProduct(Forward, ToEnemy) > 0.42f)
			{
				EnemyChar->LaunchCharacter(ToEnemy * 1450.f + FVector(0.f, 0.f, 420.f), true, true);
				UGameplayStatics::ApplyDamage(EnemyChar, 28.f, GetController(), this, UDamageType::StaticClass());
			}
		}
	}
}

void AAethelgardCharacter::SetBlocking(bool bNewBlocking)
{
	bIsBlocking = bNewBlocking;
	if (!bIsBlocking) BlockElapsed = 0.f;
}

bool AAethelgardCharacter::TryPerfectParry(AActor* Attacker)
{
	return bIsBlocking && BlockElapsed <= ParryWindowSeconds;
}
