package com.championsquiz

import android.app.Activity
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.PurchasesUpdatedListener
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONArray
import org.json.JSONObject

/**
 * Native Android Google Play Billing v7 WebView Bridge for VIP Subscriptions.
 * Attach via: webView.addJavascriptInterface(GooglePlayBillingBridge(activity, webView), "GooglePlayBilling")
 *
 * Configured Google Play Console Subscription IDs & Base Plan IDs:
 * 1. vip_1m  -> basePlanId: p1
 * 2. p2_3m   -> basePlanId: plan2
 * 3. vip_1y  -> basePlanId: year2026
 */
class GooglePlayBillingBridge(
    private val activity: Activity,
    private val webView: WebView
) : PurchasesUpdatedListener {

    companion object {
        private val ALLOWED_PLANS: Map<String, String> = mapOf(
            "vip_1m" to "p1",
            "p2_3m" to "plan2",
            "vip_1y" to "year2026"
        )
    }

    private val productDetailsMap = mutableMapOf<String, ProductDetails>()

    private val billingClient: BillingClient = BillingClient.newBuilder(activity)
        .setListener(this)
        .enablePendingPurchases()
        .build()

    fun connectAndVerify() {
        if (billingClient.isReady) {
            querySubscriptionProducts()
            queryActiveSubscriptionsInternal()
            return
        }

        billingClient.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(billingResult: BillingResult) {
                if (billingResult.responseCode == BillingClient.BillingResponseCode.OK) {
                    querySubscriptionProducts()
                    queryActiveSubscriptionsInternal()
                } else {
                    emitToWeb(
                        JSONObject().apply {
                            put("type", "billing_error")
                            put("code", billingResult.responseCode)
                            put("message", billingResult.debugMessage)
                        }
                    )
                }
            }

            override fun onBillingServiceDisconnected() {
                // Reconnect automatically on next query or purchase attempt
            }
        })
    }

    fun destroy() {
        if (billingClient.isReady) {
            billingClient.endConnection()
        }
    }

    @JavascriptInterface
    fun queryActiveSubscriptions() {
        activity.runOnUiThread {
            if (!billingClient.isReady) {
                connectAndVerify()
            } else {
                querySubscriptionProducts()
                queryActiveSubscriptionsInternal()
            }
        }
    }

    @JavascriptInterface
    fun restorePurchases() {
        queryActiveSubscriptions()
    }

    @JavascriptInterface
    fun launchSubscriptionFlow(productId: String, basePlanId: String) {
        val expectedBasePlan = ALLOWED_PLANS[productId]
        if (expectedBasePlan == null || expectedBasePlan != basePlanId) {
            emitToWeb(
                JSONObject().apply {
                    put("type", "purchase_error")
                    put("message", "Invalid subscription plan identifier")
                }
            )
            return
        }

        activity.runOnUiThread {
            if (!billingClient.isReady) {
                connectAndVerify()
                emitToWeb(
                    JSONObject().apply {
                        put("type", "purchase_error")
                        put("message", "Google Play Billing is initializing, please try again.")
                    }
                )
                return@runOnUiThread
            }

            val cachedDetails = productDetailsMap[productId]
            if (cachedDetails != null) {
                startFlowWithDetails(cachedDetails, basePlanId)
            } else {
                querySubscriptionProducts {
                    val details = productDetailsMap[productId]
                    if (details != null) {
                        startFlowWithDetails(details, basePlanId)
                    } else {
                        emitToWeb(
                            JSONObject().apply {
                                put("type", "purchase_error")
                                put("message", "Subscription plan not available on Google Play.")
                            }
                        )
                    }
                }
            }
        }
    }

    private fun startFlowWithDetails(details: ProductDetails, basePlanId: String) {
        val offerDetails = details.subscriptionOfferDetails
            ?.firstOrNull { it.basePlanId == basePlanId }
            ?: details.subscriptionOfferDetails?.firstOrNull()

        if (offerDetails == null) {
            emitToWeb(
                JSONObject().apply {
                    put("type", "purchase_error")
                    put("message", "Base plan offer not found for $basePlanId")
                }
            )
            return
        }

        val productParams = BillingFlowParams.ProductDetailsParams.newBuilder()
            .setProductDetails(details)
            .setOfferToken(offerDetails.offerToken)
            .build()

        val flowParams = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(listOf(productParams))
            .build()

        val result = billingClient.launchBillingFlow(activity, flowParams)
        if (result.responseCode != BillingClient.BillingResponseCode.OK) {
            emitToWeb(
                JSONObject().apply {
                    put("type", "purchase_error")
                    put("code", result.responseCode)
                    put("message", result.debugMessage)
                }
            )
        }
    }

    private fun querySubscriptionProducts(onComplete: (() -> Unit)? = null) {
        val productList = ALLOWED_PLANS.keys.map { productId ->
            QueryProductDetailsParams.Product.newBuilder()
                .setProductId(productId)
                .setProductType(BillingClient.ProductType.SUBS)
                .build()
        }

        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(productList)
            .build()

        billingClient.queryProductDetailsAsync(params) { billingResult, productDetailsList ->
            if (billingResult.responseCode == BillingClient.BillingResponseCode.OK) {
                val items = JSONArray()
                productDetailsList.forEach { details ->
                    productDetailsMap[details.productId] = details
                    val expectedBasePlan = ALLOWED_PLANS[details.productId]
                    val matchedOffer = details.subscriptionOfferDetails
                        ?.firstOrNull { it.basePlanId == expectedBasePlan }
                        ?: details.subscriptionOfferDetails?.firstOrNull()
                    val firstPhase = matchedOffer?.pricingPhases?.pricingPhaseList?.firstOrNull()

                    items.put(
                        JSONObject().apply {
                            put("productId", details.productId)
                            put("basePlanId", matchedOffer?.basePlanId ?: expectedBasePlan ?: "")
                            put("title", details.title)
                            put("description", details.description)
                            put("formattedPrice", firstPhase?.formattedPrice ?: "")
                            put("currencyCode", firstPhase?.priceCurrencyCode ?: "")
                        }
                    )
                }

                emitToWeb(
                    JSONObject().apply {
                        put("type", "products_loaded")
                        put("products", items)
                    }
                )
            }
            activity.runOnUiThread { onComplete?.invoke() }
        }
    }

    private fun queryActiveSubscriptionsInternal() {
        val params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.SUBS)
            .build()

        billingClient.queryPurchasesAsync(params) { billingResult, purchases ->
            if (billingResult.responseCode != BillingClient.BillingResponseCode.OK) {
                return@queryPurchasesAsync
            }

            val activePurchase = purchases.firstOrNull { purchase ->
                purchase.purchaseState == Purchase.PurchaseState.PURCHASED &&
                    purchase.products.any { ALLOWED_PLANS.containsKey(it) }
            }

            if (activePurchase != null) {
                acknowledgeIfNeeded(activePurchase) {
                    val activeProductId = activePurchase.products.first { ALLOWED_PLANS.containsKey(it) }
                    emitToWeb(
                        JSONObject().apply {
                            put("type", "subscription_status")
                            put("active", true)
                            put("productId", activeProductId)
                            put("basePlanId", ALLOWED_PLANS[activeProductId] ?: "")
                        }
                    )
                }
            } else {
                emitToWeb(
                    JSONObject().apply {
                        put("type", "subscription_status")
                        put("active", false)
                    }
                )
            }
        }
    }

    override fun onPurchasesUpdated(
        billingResult: BillingResult,
        purchases: MutableList<Purchase>?
    ) {
        when (billingResult.responseCode) {
            BillingClient.BillingResponseCode.OK -> {
                val validPurchase = purchases?.firstOrNull { purchase ->
                    purchase.purchaseState == Purchase.PurchaseState.PURCHASED &&
                        purchase.products.any { ALLOWED_PLANS.containsKey(it) }
                }
                if (validPurchase != null) {
                    acknowledgeIfNeeded(validPurchase) {
                        val activeProductId = validPurchase.products.first { ALLOWED_PLANS.containsKey(it) }
                        emitToWeb(
                            JSONObject().apply {
                                put("type", "purchase_success")
                                put("active", true)
                                put("productId", activeProductId)
                                put("basePlanId", ALLOWED_PLANS[activeProductId] ?: "")
                            }
                        )
                    }
                }
            }
            BillingClient.BillingResponseCode.USER_CANCELED -> {
                emitToWeb(
                    JSONObject().apply {
                        put("type", "purchase_cancelled")
                    }
                )
            }
            BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED -> {
                queryActiveSubscriptionsInternal()
            }
            else -> {
                emitToWeb(
                    JSONObject().apply {
                        put("type", "purchase_error")
                        put("code", billingResult.responseCode)
                        put("message", billingResult.debugMessage)
                    }
                )
            }
        }
    }

    private fun acknowledgeIfNeeded(purchase: Purchase, onDone: () -> Unit) {
        if (purchase.isAcknowledged) {
            onDone()
            return
        }
        val ackParams = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.purchaseToken)
            .build()
        billingClient.acknowledgePurchase(ackParams) { ackResult ->
            if (ackResult.responseCode == BillingClient.BillingResponseCode.OK) {
                onDone()
            } else {
                emitToWeb(
                    JSONObject().apply {
                        put("type", "purchase_error")
                        put("code", ackResult.responseCode)
                        put("message", ackResult.debugMessage)
                    }
                )
            }
        }
    }

    private fun emitToWeb(payload: JSONObject) {
        val serialized = payload.toString()
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.__onGooglePlayBillingEvent && window.__onGooglePlayBillingEvent($serialized);",
                null
            )
        }
    }
}
